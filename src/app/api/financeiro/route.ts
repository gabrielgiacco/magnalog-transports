import { NextRequest, NextResponse } from "next/server";
import { requireApi } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { calcularSaldoMotorista } from "@/lib/saldo-motorista";
import { listarAcertosMotoristas } from "@/lib/financeiro/acertos-motoristas";
import { sincronizarLancamentosAcerto } from "@/lib/financeiro/acerto-lancamentos";

export async function GET(req: NextRequest) {
  const auth = await requireApi();
  if (!auth.ok) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  const session = auth.session;

  const user = session.user as any;
  if (!["ADMIN", "FINANCEIRO"].includes(user.role)) {
    return NextResponse.json({ error: "Acesso negado" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const { viagens, totais } = await listarAcertosMotoristas({
    aba: searchParams.get("aba") || "acertos", // "acertos" ou "previsao"
    search: searchParams.get("cliente"),
    pendente: searchParams.get("pendente") === "true",
    dataInicio: searchParams.get("dataInicio"),
    dataFim: searchParams.get("dataFim"),
  });

  return NextResponse.json({
    entregas: viagens, // maintain key name for frontend compatibility
    total: viagens.length,
    pages: 1, // pagination simplified for unified view
    totais,
  });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireApi();
  if (!auth.ok) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  const session = auth.session;

  const user = session.user as any;
  if (!["ADMIN", "FINANCEIRO"].includes(user.role)) {
    return NextResponse.json({ error: "Acesso negado" }, { status: 403 });
  }

  const body = await req.json();
  const { 
    id, 
    isRota,
    isComplementar,
    adiantamentoMotorista, dataAdiantamento, 
    descontosMotorista, 
    dataPagamentoSaldo, 
    statusCanhoto,
    valorMotorista,
    valorSaida,
    valorDescarga,
    dataFrete
  } = body;

  if (isComplementar) {
    const current = await prisma.entrega.findUnique({ where: { id }, include: { motoristaCompl: true } });
    if (!current) return NextResponse.json({ error: "Não encontrada" }, { status: 404 });

    const vMotorista = valorMotorista ?? current.valorMotoristaCompl ?? 0;
    const vAdiantamento = adiantamentoMotorista ?? current.adiantamentoMotoristaCompl ?? 0;
    const vSaida = valorSaida ?? current.valorSaidaCompl ?? 0;
    const vDescontos = descontosMotorista ?? current.descontosMotoristaCompl ?? 0;
    
    const saldoFinalMotorista = vMotorista - vAdiantamento - vSaida - vDescontos;

    const updateData: any = {
      ...(valorMotorista !== undefined && { valorMotoristaCompl: valorMotorista }),
      ...(valorSaida !== undefined && { valorSaidaCompl: valorSaida }),
      ...(adiantamentoMotorista !== undefined && { adiantamentoMotoristaCompl: adiantamentoMotorista }),
      ...(dataAdiantamento !== undefined && { dataAdiantamentoCompl: dataAdiantamento ? new Date(dataAdiantamento) : null }),
      ...(descontosMotorista !== undefined && { descontosMotoristaCompl: descontosMotorista }),
      ...(dataPagamentoSaldo !== undefined && { dataPagamentoSaldoCompl: dataPagamentoSaldo ? new Date(dataPagamentoSaldo) : null }),
      ...(statusCanhoto !== undefined && { statusCanhotoCompl: statusCanhoto }),
      saldoMotoristaCompl: saldoFinalMotorista,
    };

    if (dataFrete !== undefined && dataFrete) {
      updateData.dataAgendada = new Date(dataFrete);
    }

    const result = await prisma.entrega.update({
      where: { id },
      data: updateData,
    });

    try {
      const dataPgSaldo = dataPagamentoSaldo !== undefined ? (dataPagamentoSaldo ? new Date(dataPagamentoSaldo) : null) : current.dataPagamentoSaldoCompl;
      const dataAdiant = dataAdiantamento !== undefined ? (dataAdiantamento ? new Date(dataAdiantamento) : null) : current.dataAdiantamentoCompl;

      await sincronizarLancamentosAcerto({
        alvo: { entregaId: id },
        favorecido: current.motoristaCompl?.nome || "Motorista Compl.",
        dataBase: current.dataEntrega || current.createdAt,
        componentes: [
          { descricao: "Acerto Motorista Compl. -", valor: saldoFinalMotorista, dataPagamento: dataPgSaldo, subcategoria: "Pagamento Motorista", sufixo: `${current.codigo} (Compl.)` },
          { descricao: "Adiantamento Motorista Compl. -", valor: vAdiantamento, dataPagamento: dataAdiant, subcategoria: "Adiantamento Motorista", sufixo: `${current.codigo} (Compl.)` },
          { descricao: "Saída/Pedágio Compl. -", valor: vSaida, dataPagamento: dataPgSaldo, subcategoria: "Vale / Pedágio", sufixo: `${current.codigo} (Compl.)` },
        ],
      });
    } catch (e) {
      console.error("Erro ao sincronizar ERP complementar", e);
    }

    return NextResponse.json(result);
  }

  const model = isRota ? prisma.rota : prisma.entrega;
  const current = await (model as any).findUnique({ where: { id }, include: { motorista: true } });
  if (!current) return NextResponse.json({ error: "Não encontrada" }, { status: 404 });

  // Compute balance
  const vMotorista = valorMotorista ?? current.valorMotorista ?? 0;
  const vAdiantamento = adiantamentoMotorista ?? current.adiantamentoMotorista ?? 0;
  const vSaida = valorSaida ?? current.valorSaida ?? 0;
  const vDescontos = descontosMotorista ?? current.descontosMotorista ?? 0;

  const saldoFinalMotorista = calcularSaldoMotorista({
    valorMotorista: vMotorista,
    adiantamentoMotorista: vAdiantamento,
    valorSaida: vSaida,
    descontosMotorista: vDescontos,
  });

  // Build update data
  const updateData: any = {
    ...(valorMotorista !== undefined && { valorMotorista }),
    ...(valorSaida !== undefined && { valorSaida }),
    ...(valorDescarga !== undefined && { valorDescarga }),
    ...(adiantamentoMotorista !== undefined && { adiantamentoMotorista }),
    ...(dataAdiantamento !== undefined && { dataAdiantamento: dataAdiantamento ? new Date(dataAdiantamento) : null }),
    ...(descontosMotorista !== undefined && { descontosMotorista }),
    ...(dataPagamentoSaldo !== undefined && { dataPagamentoSaldo: dataPagamentoSaldo ? new Date(dataPagamentoSaldo) : null }),
    ...(statusCanhoto !== undefined && { statusCanhoto }),
    saldoMotorista: saldoFinalMotorista,
  };

  // Update date if changed
  if (dataFrete !== undefined && dataFrete) {
    if (isRota) {
      updateData.data = new Date(dataFrete);
    } else {
      updateData.dataAgendada = new Date(dataFrete);
    }
  }

  const result = await (model as any).update({
    where: { id },
    data: updateData,
  });

  // If date changed on a route, also update dataAgendada on all linked deliveries
  if (dataFrete && isRota) {
    await prisma.entrega.updateMany({
      where: { rotaId: id },
      data: { dataAgendada: new Date(dataFrete) },
    });
  }

  // ERP Sync: Auto-generate/Update Lancamentos Financeiros
  try {
    const dataPgSaldo = dataPagamentoSaldo !== undefined ? (dataPagamentoSaldo ? new Date(dataPagamentoSaldo) : null) : current.dataPagamentoSaldo;
    const dataAdiant = dataAdiantamento !== undefined ? (dataAdiantamento ? new Date(dataAdiantamento) : null) : current.dataAdiantamento;
    const vDescarga = valorDescarga ?? current.valorDescarga ?? 0;

    await sincronizarLancamentosAcerto({
      alvo: isRota ? { rotaId: id } : { entregaId: id },
      favorecido: current.motorista?.nome || "Motorista",
      dataBase: current.data || current.dataEntrega || current.createdAt,
      componentes: [
        { descricao: "Acerto Motorista -", valor: saldoFinalMotorista, dataPagamento: dataPgSaldo, subcategoria: "Pagamento Motorista", sufixo: current.codigo },
        { descricao: "Adiantamento Motorista -", valor: vAdiantamento, dataPagamento: dataAdiant, subcategoria: "Adiantamento Motorista", sufixo: current.codigo },
        { descricao: "Descarga -", valor: vDescarga, dataPagamento: dataPgSaldo, subcategoria: "Descarga (Chapa)", sufixo: current.codigo },
        { descricao: "Saída/Pedágio -", valor: vSaida, dataPagamento: dataPgSaldo, subcategoria: "Vale / Pedágio", sufixo: current.codigo },
      ],
    });
  } catch (e) {
    console.error("Erro ao sincronizar ERP financeiro", e);
  }

  return NextResponse.json(result);
}
