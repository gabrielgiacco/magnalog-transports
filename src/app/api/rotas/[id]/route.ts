import { NextRequest, NextResponse } from "next/server";
import { requireApi } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { ORDEM_PARADAS } from "@/lib/upload-token";
import { moverRota } from "@/lib/rota-mover";
import { etapaDaRota, statusParaNovaEntrega } from "@/lib/rota-etapa";
import { mudancasPara, registrarStatus, statusAntes } from "@/lib/status-historico";
import { calcularSaldoMotorista } from "@/lib/saldo-motorista";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireApi();
  if (!auth.ok) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  const rota = await prisma.rota.findUnique({
    where: { id: params.id },
    include: {
      motorista: true,
      veiculo: true,
      entregas: {
        include: {
          notas: { select: { id: true, numero: true, valorNota: true } },
        },
        orderBy: [...ORDEM_PARADAS],
      },
      qualidade: { select: { id: true } },
    },
  });

  if (!rota) return NextResponse.json({ error: "Não encontrada" }, { status: 404 });
  return NextResponse.json(rota);
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireApi();
  if (!auth.ok) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  const body = await req.json();
  const data: any = {};

  if (body.status) data.status = body.status;
  if (body.motoristaId !== undefined) {
    data.motoristaId = body.motoristaId === "" ? null : body.motoristaId;
    if (data.motoristaId && body.valorMotorista === undefined) {
      const moto = await prisma.motorista.findUnique({ where: { id: data.motoristaId }, select: { tipo: true, valorDiaria: true } });
      if (moto) {
        if (moto.tipo === "FROTA") data.valorMotorista = 0;
        else if (moto.tipo === "DIARIA") {
          // Buscar a data da rota atual para verificar se já existe diária no mesmo dia
          const rotaAtual = await prisma.rota.findUnique({ where: { id: params.id }, select: { data: true } });
          const rotaDate = body.data ? new Date(body.data) : rotaAtual?.data || new Date();
          const diaInicio = new Date(rotaDate); diaInicio.setHours(0,0,0,0);
          const diaFim = new Date(rotaDate); diaFim.setHours(23,59,59,999);
          const [rotasMesmoDia, entregasMesmoDia] = await Promise.all([
            prisma.rota.count({ where: { id: { not: params.id }, motoristaId: data.motoristaId, data: { gte: diaInicio, lte: diaFim }, status: { not: "CANCELADA" } } }),
            prisma.entrega.count({ where: { motoristaId: data.motoristaId, rotaId: null, dataAgendada: { gte: diaInicio, lte: diaFim }, status: { notIn: ["PROGRAMADO", "EM_SEPARACAO"] } } }),
          ]);
          data.valorMotorista = (rotasMesmoDia + entregasMesmoDia) === 0 ? (moto.valorDiaria || 0) : 0;
        }
      }
    }
  }
  if (body.veiculoId !== undefined) data.veiculoId = body.veiculoId === "" ? null : body.veiculoId;
  if (body.data) data.data = new Date(body.data);
  if (body.valorMotorista !== undefined) data.valorMotorista = parseFloat(body.valorMotorista) || 0;
  if (body.observacoes !== undefined) data.observacoes = body.observacoes;
  // Frete combinado mudou: o saldo do acerto acompanha (frete - adiantamento - saida - descontos).
  if (data.valorMotorista !== undefined) {
    const atual = await prisma.rota.findUnique({ where: { id: params.id }, select: { adiantamentoMotorista: true, valorSaida: true, descontosMotorista: true } });
    data.saldoMotorista = calcularSaldoMotorista({ ...atual, valorMotorista: data.valorMotorista });
  }

  // Validação antes de qualquer escrita: se alguma entrega não puder entrar ou
  // sair, a operação inteira é recusada (nada fica gravado pela metade).
  if (body.removeEntregaId) {
    const naRota = await prisma.entrega.count({ where: { id: body.removeEntregaId, rotaId: params.id } });
    if (naRota === 0) return NextResponse.json({ error: "Entrega não está nesta rota" }, { status: 404 });
  }
  const idsParaAdicionar: string[] = [
    ...(body.addEntregaId ? [body.addEntregaId as string] : []),
    ...(Array.isArray(body.addEntregaIds) ? (body.addEntregaIds as string[]) : []),
  ];
  if (idsParaAdicionar.length > 0) {
    const candidatas = await prisma.entrega.findMany({
      where: { id: { in: idsParaAdicionar } },
      select: { id: true, codigo: true, status: true, rotaId: true },
    });
    if (candidatas.length !== new Set(idsParaAdicionar).size) {
      return NextResponse.json({ error: "Alguma entrega informada não foi encontrada" }, { status: 404 });
    }
    const concluidas = candidatas.filter((e) => e.status === "ENTREGUE" || e.status === "FINALIZADO");
    if (concluidas.length > 0) {
      return NextResponse.json({ error: `Entrega já concluída não pode entrar na rota: ${concluidas.map((e) => e.codigo).join(", ")}` }, { status: 400 });
    }
    const outraRota = candidatas.filter((e) => e.rotaId && e.rotaId !== params.id);
    if (outraRota.length > 0) {
      return NextResponse.json({ error: `Entrega já está em outra rota: ${outraRota.map((e) => e.codigo).join(", ")}. Tire da outra rota antes.` }, { status: 400 });
    }
  }

  // 1. Recalcular totais se houve mudança nas entregas (isso precisa ser feito antes do update final da rota)
  const queryEntregas = await prisma.entrega.findMany({
    where: { rotaId: params.id },
    select: { pesoTotal: true, volumeTotal: true },
  });
  data.pesoTotal = queryEntregas.reduce((s: number, e: any) => s + e.pesoTotal, 0);
  data.volumeTotal = queryEntregas.reduce((s: number, e: any) => s + e.volumeTotal, 0);

  // 2. Etapa da rota (Em Separação → Carregado → Em Rota → Entregue → Finalizado):
  //    mesma regra do Kanban, que também ajusta o status interno da rota.
  if (body.etapa) {
    const r = await prisma.$transaction((tx) =>
      moverRota(tx, params.id, body.etapa, body.dataEntrega ? new Date(body.dataEntrega) : null)
    );
    if (!r.ok) return NextResponse.json({ error: r.erro, message: r.mensagem }, { status: r.http });
  }

  // 3. Atualizar a rota
  const updatedRota = await prisma.rota.update({
    where: { id: params.id },
    data,
    include: { motorista: true, veiculo: true, entregas: true },
  });
  // Entrega que entra agora acompanha a etapa da rota (Carregado ou Em Rota); senão Em Separação.
  const statusNovaEntrega = statusParaNovaEntrega(etapaDaRota(updatedRota.entregas.map((e) => e.status)));

  // 3. Se mudou motorista, veículo ou valor, propagar para TODAS as entregas da rota
  if (body.motoristaId !== undefined || body.veiculoId !== undefined || body.valorMotorista !== undefined) {
    await prisma.entrega.updateMany({
      where: { rotaId: params.id },
      data: {
        motoristaId: (updatedRota as any).motoristaId,
        veiculoId: (updatedRota as any).veiculoId,
        valorMotorista: (updatedRota as any).valorMotorista,
      }
    });
  }

  // As NFs da rota ficam agendadas para a data da rota: mudou a data, muda o agendamento de todas.
  if (body.data) {
    await prisma.entrega.updateMany({ where: { rotaId: params.id }, data: { dataAgendada: updatedRota.data } });
  }

  // 4. Lógica específica para Adicionar/Remover entregas individuais (herdar ou limpar)
  if (body.addEntregaId) {
    const antes = await statusAntes(prisma, { id: body.addEntregaId });
    await prisma.entrega.update({
      where: { id: body.addEntregaId },
      data: {
        rotaId: params.id,
        motoristaId: (updatedRota as any).motoristaId,
        veiculoId: (updatedRota as any).veiculoId,
        valorMotorista: (updatedRota as any).valorMotorista,
        dataAgendada: updatedRota.data,
        status: statusNovaEntrega
      },
    });
    await registrarStatus(prisma, mudancasPara(antes, statusNovaEntrega), "ROTA", auth.user.id);
  }
  if (body.addEntregaIds && Array.isArray(body.addEntregaIds)) {
    const ids = body.addEntregaIds as string[];
    // Entrega adicionada depois vai para o fim da sequencia.
    const ultima = await prisma.entrega.aggregate({ where: { rotaId: params.id }, _max: { ordemRota: true } });
    let proxima = (ultima._max.ordemRota ?? 0) + 1;
    const antesAdd = await statusAntes(prisma, { id: { in: ids } });
    await prisma.$transaction([
      ...ids.map((id) => prisma.entrega.update({ where: { id }, data: { ordemRota: proxima++ } })),
      prisma.entrega.updateMany({
        where: { id: { in: ids } },
        data: {
          rotaId: params.id,
          motoristaId: (updatedRota as any).motoristaId,
          veiculoId: (updatedRota as any).veiculoId,
          valorMotorista: (updatedRota as any).valorMotorista,
          dataAgendada: updatedRota.data,
          status: statusNovaEntrega
        },
      }),
    ]);
    await registrarStatus(prisma, mudancasPara(antesAdd, statusNovaEntrega), "ROTA", auth.user.id);
  }
  // Rota cancelada solta as entregas que ainda nao foram entregues, para poderem
  // entrar em outra rota. Entregue/Finalizado ficam como historico.
  if (data.status === "CANCELADA") {
    const antesCancel = await statusAntes(prisma, { rotaId: params.id, status: { notIn: ["ENTREGUE", "FINALIZADO"] } });
    await prisma.entrega.updateMany({
      where: { rotaId: params.id, status: { notIn: ["ENTREGUE", "FINALIZADO"] } },
      data: {
        rotaId: null,
        ordemRota: null,
        uploadToken: null,
        uploadTokenExpira: null,
        motoristaId: null,
        veiculoId: null,
        valorMotorista: 0,
        status: "PROGRAMADO"
      },
    });
    await registrarStatus(prisma, mudancasPara(antesCancel, "PROGRAMADO"), "ROTA", auth.user.id);
  }
  if (body.removeEntregaId) {
    const antesRemove = await statusAntes(prisma, { id: body.removeEntregaId });
    await prisma.entrega.updateMany({
      where: { id: body.removeEntregaId, rotaId: params.id },
      data: {
        rotaId: null,
        // Sai da sequencia e do link da rota: o motorista nao pode agir numa
        // parada que a equipe tirou.
        ordemRota: null,
        uploadToken: null,
        uploadTokenExpira: null,
        motoristaId: null,
        veiculoId: null,
        valorMotorista: 0,
        status: "PROGRAMADO"
      },
    });
    await registrarStatus(prisma, mudancasPara(antesRemove, "PROGRAMADO"), "ROTA", auth.user.id);
  }

  return NextResponse.json(updatedRota);
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireApi(["ADMIN"]);
  if (!auth.ok) return NextResponse.json({ error: "Não autorizado (Apenas Admins)" }, { status: 403 });

  try {
    // 1. Desvincular todas as entregas e resetar seus campos
    const antesDelete = await statusAntes(prisma, { rotaId: params.id });
    await prisma.entrega.updateMany({
      where: { rotaId: params.id },
      data: {
        rotaId: null,
        motoristaId: null,
        veiculoId: null,
        valorMotorista: 0,
        status: "PROGRAMADO"
      }
    });
    await registrarStatus(prisma, mudancasPara(antesDelete, "PROGRAMADO"), "ROTA", auth.user.id);

    // 2. Excluir a rota
    await prisma.rota.delete({
      where: { id: params.id }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Erro ao excluir rota:", error);
    return NextResponse.json({ error: "Erro ao excluir rota" }, { status: 500 });
  }
}
