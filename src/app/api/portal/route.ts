import { NextRequest, NextResponse } from "next/server";
import { requireApi } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { logFromRequest } from "@/lib/audit";
import { selectEntregaPortal } from "@/lib/portal-notas";
import { diaValido } from "@/lib/periodo-portal";

export async function GET(req: NextRequest) {
  const auth = await requireApi(["CLIENTE", "ADMIN"]);
  if (!auth.ok) return auth.response;
  const session = auth.session;

  const sessionUser = session.user as any;

  // Buscar fornecedores autorizados para o usuário
  const autorizados = await prisma.fornecedorAutorizado.findMany({
    where: { userId: sessionUser.id },
    select: { cnpjEmitente: true },
  });

  if (!autorizados.length) {
    return NextResponse.json({ notas: [], mensagem: "Nenhum fornecedor autorizado para visualização." });
  }

  const cnpjs = autorizados.map((a: any) => a.cnpjEmitente);

  const { searchParams } = new URL(req.url);
  const page = parseInt(searchParams.get("page") || "1");
  const limit = 50;
  const skip = (page - 1) * limit;
  const busca = searchParams.get("numero");
  const status = searchParams.get("status");
  const emitente = searchParams.get("emitente");
  const cidade = searchParams.get("cidade");
  const dataEmissao = searchParams.get("dataEmissao");
  const destinatario = searchParams.get("destinatario");
  const volumes = searchParams.get("volumes");
  const peso = searchParams.get("peso");
  const dataAgendada = searchParams.get("dataAgendada");
  const dataChegada = searchParams.get("dataChegada");
  const dataEntrega = searchParams.get("dataEntrega");
  // Periodo (semana/quinzena) escolhido no seletor: intervalo da data de entrega
  const entregaDe = searchParams.get("entregaDe");
  const entregaAte = searchParams.get("entregaAte");


  const where: any = {
    emitenteCnpj: { in: cnpjs },
  };

  if (emitente) {
    where.emitenteRazao = { contains: emitente, mode: "insensitive" };
  }

  if (cidade) {
    where.cidade = { contains: cidade, mode: "insensitive" };
  }

  if (destinatario) {
    where.destinatarioRazao = { contains: destinatario, mode: "insensitive" };
  }

  if (volumes) {
    const vVal = parseInt(volumes);
    if (!isNaN(vVal)) {
      where.volumes = vVal;
    }
  }

  if (peso) {
    const pVal = parseFloat(peso);
    if (!isNaN(pVal)) {
      where.pesoBruto = pVal;
    }
  }

  if (dataEmissao) {
    const start = new Date(dataEmissao);
    start.setUTCHours(0, 0, 0, 0);
    const end = new Date(dataEmissao);
    end.setUTCHours(23, 59, 59, 999);
    where.dataEmissao = { gte: start, lte: end };
  }


  // Varios termos separados por ";" (ex.: 1234;5678) trazem as notas de qualquer um deles
  const termos = (busca || "").split(";").map((t) => t.trim()).filter(Boolean);
  if (termos.length) {
    const orConditions: any[] = [];
    for (const termo of termos) {
      orConditions.push(
        { numero: { contains: termo } },
        { destinatarioRazao: { contains: termo, mode: "insensitive" } },
        { emitenteRazao: { contains: termo, mode: "insensitive" } },
        { cidade: { contains: termo, mode: "insensitive" } },
        { endereco: { contains: termo, mode: "insensitive" } },
        { bairro: { contains: termo, mode: "insensitive" } },
        { cep: { contains: termo, mode: "insensitive" } },
        { chaveAcesso: { contains: termo } },
        { xmlOriginal: { contains: termo, mode: "insensitive" } },
      );
      const digits = termo.replace(/\D/g, "");
      if (digits.length > 0) {
        orConditions.push({ destinatarioCnpj: { contains: digits } });
      }
    }
    where.OR = orConditions;
  }

  const entregaFilters: any = {};
  if (status) {
    if (status === "FINALIZADAS") {
      entregaFilters.status = { in: ["ENTREGUE", "FINALIZADO"] };
    } else {
      entregaFilters.status = status;
    }
  }

  if (dataAgendada) {
    const start = new Date(dataAgendada);
    start.setUTCHours(0, 0, 0, 0);
    const end = new Date(dataAgendada);
    end.setUTCHours(23, 59, 59, 999);
    entregaFilters.dataAgendada = { gte: start, lte: end };
  }

  if (dataChegada) {
    const start = new Date(dataChegada);
    start.setUTCHours(0, 0, 0, 0);
    const end = new Date(dataChegada);
    end.setUTCHours(23, 59, 59, 999);
    entregaFilters.dataChegada = { gte: start, lte: end };
  }

  if (diaValido(entregaDe) && diaValido(entregaAte)) {
    entregaFilters.dataEntrega = { gte: new Date(`${entregaDe}T00:00:00.000Z`), lte: new Date(`${entregaAte}T23:59:59.999Z`) };
  }

  if (dataEntrega) {
    const start = new Date(dataEntrega);
    start.setUTCHours(0, 0, 0, 0);
    const end = new Date(dataEntrega);
    end.setUTCHours(23, 59, 59, 999);
    entregaFilters.dataEntrega = { gte: start, lte: end };
  }

  if (Object.keys(entregaFilters).length > 0) {
    where.entrega = entregaFilters;
  }


  const [notas, total] = await Promise.all([
    prisma.notaFiscal.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        entrega: { select: selectEntregaPortal(cnpjs) },
      },
    }),
    prisma.notaFiscal.count({ where }),
  ]);

  // Os cartoes ignoram so o filtro de status (para mostrar os totais da busca
  // atual); as datas, inclusive o periodo, continuam valendo.
  const chartWhere = { ...where };
  delete chartWhere.entrega;
  const { status: _status, ...datasEntrega } = entregaFilters;
  const contar = (statusEntrega: any) =>
    prisma.notaFiscal.count({ where: { ...chartWhere, entrega: { ...datasEntrega, status: statusEntrega } } });

  const [countEmSeparacao, countOcorrencia, countFinalizadas, countEmRota] = await Promise.all([
    contar("EM_SEPARACAO"),
    contar("OCORRENCIA"),
    contar({ in: ["ENTREGUE", "FINALIZADO"] }),
    contar("EM_ROTA"),
  ]);

  // Auditoria — registra acesso e/ou busca no portal
  const filtrosAplicados: Record<string, any> = {};
  if (busca) filtrosAplicados.busca = busca;
  if (status) filtrosAplicados.status = status;
  if (emitente) filtrosAplicados.emitente = emitente;
  if (cidade) filtrosAplicados.cidade = cidade;
  if (destinatario) filtrosAplicados.destinatario = destinatario;
  if (dataEmissao) filtrosAplicados.dataEmissao = dataEmissao;
  if (dataAgendada) filtrosAplicados.dataAgendada = dataAgendada;
  if (dataChegada) filtrosAplicados.dataChegada = dataChegada;
  if (dataEntrega) filtrosAplicados.dataEntrega = dataEntrega;
  if (entregaDe && entregaAte) filtrosAplicados.periodoEntrega = `${entregaDe} a ${entregaAte}`;
  if (volumes) filtrosAplicados.volumes = volumes;
  if (peso) filtrosAplicados.peso = peso;

  const tipoEvento = Object.keys(filtrosAplicados).length > 0 ? "PORTAL_BUSCA" : "PORTAL_ACESSO";
  await logFromRequest(req, tipoEvento, {
    user: { id: sessionUser.id, email: sessionUser.email, name: sessionUser.name, role: sessionUser.role },
    detalhes: { filtros: filtrosAplicados, total, page },
  });

  return NextResponse.json({
    notas,
    total,
    pages: Math.ceil(total / limit),
    stats: {
      EM_SEPARACAO: countEmSeparacao,
      OCORRENCIA: countOcorrencia,
      FINALIZADAS: countFinalizadas,
      EM_ROTA: countEmRota
    }
  });
}
