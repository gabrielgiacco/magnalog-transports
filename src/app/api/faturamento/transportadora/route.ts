import { NextRequest, NextResponse } from "next/server";
import { requireApi } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { ratearCobrancaTransportadora, type CteCobranca, type EntregaCobranca } from "@/lib/financeiro/cobranca-transportadora";

export const dynamic = "force-dynamic";

type PreviewItem = {
  entregaId: string;
  cteId: string | null;
  cteNumero: string | null;
  cteValorTotal: number;
  codigoEntrega: string;
  destinatarioRazao: string | null;
  cidade: string | null;
  nfs: string;
  quantidadePaletes: number;
  dataEntrega: string | null;
  valorPercentualCTE: number;
  valorTaxaEntrega: number;
  valorPaletizacao: number;
  valorArmazenagem: number;
  valorDiaria: number;
  valorDescarga: number;
  subtotal: number;
};

async function calcular(transportadoraCnpj: string, inicio: Date, fim: Date) {
  const cnpj = transportadoraCnpj.replace(/\D/g, "");
  const acordo = await prisma.acordoTransportadora.findUnique({ where: { transportadoraCnpj: cnpj } });
  if (!acordo) return { erro: "SEM_ACORDO" as const };

  const ctes = await prisma.cTe.findMany({
    where: {
      emitenteCnpj: cnpj,
      dataEmissao: { gte: inicio, lte: fim },
    },
    include: {
      notas: {
        include: {
          entrega: {
            include: {
              // Diaria cancelada nao entra na fatura
              diarias: { where: { status: { not: "CANCELADA" } }, select: { valor: true } },
            },
          },
        },
      },
    },
    orderBy: { dataEmissao: "asc" },
  });

  // Entregas que ja estao em outra fatura desta transportadora (nao cobrar de novo)
  const idsEntregas = new Set<string>();
  for (const cte of ctes) for (const nf of cte.notas) if (nf.entrega) idsEntregas.add(nf.entrega.id);
  const itensAnteriores = await prisma.itemFaturaTransportadora.findMany({
    where: {
      entregaId: { in: Array.from(idsEntregas) },
      fatura: { transportadoraCnpj: cnpj, status: { not: "CANCELADA" } },
    },
    select: { entregaId: true },
  });
  const jaFaturadas = new Set(itensAnteriores.map((i) => i.entregaId));

  const ctesPorId = new Map<string, (typeof ctes)[number]>();
  const entregasPorId = new Map<string, any>();
  const cobrancaPorEntrega = new Map<string, EntregaCobranca>();
  const nfsPorPar = new Map<string, string>();
  const ctesCobranca: CteCobranca[] = [];

  for (const cte of ctes) {
    const entregasMap = new Map<string, { entrega: any; nfs: string[] }>();
    for (const nf of cte.notas) {
      if (!nf.entrega) continue;
      const cur = entregasMap.get(nf.entrega.id) || { entrega: nf.entrega, nfs: [] };
      cur.nfs.push(nf.numero);
      entregasMap.set(nf.entrega.id, cur);
    }

    const entregasArr = Array.from(entregasMap.values());
    if (entregasArr.length === 0) continue;
    ctesPorId.set(cte.id, cte);
    ctesCobranca.push({ id: cte.id, valorReceber: cte.valorReceber || 0, entregaIds: entregasArr.map((x) => x.entrega.id) });

    for (const { entrega, nfs } of entregasArr) {
      entregasPorId.set(entrega.id, entrega);
      cobrancaPorEntrega.set(entrega.id, {
        quantidadePaletes: entrega.quantidadePaletes || 0,
        valorArmazenagem: entrega.valorArmazenagem || 0,
        valorDescarga: entrega.valorDescarga || 0,
        valorDiaria: (entrega.diarias || []).reduce((s: number, d: any) => s + (d.valor || 0), 0),
      });
      nfsPorPar.set(`${cte.id}|${entrega.id}`, nfs.join(", "));
    }
  }

  // Taxa de entrega vem do acordo, por entrega. O valorFrete da entrega e o valor
  // do CT-e parceiro (ja coberto pelo percentual), por isso nao entra aqui.
  const parcelas = ratearCobrancaTransportadora({
    ctes: ctesCobranca,
    entregas: cobrancaPorEntrega,
    percentualCTE: acordo.percentualCTE,
    taxaEntrega: acordo.taxaEntrega,
    valorPaleteFixo: acordo.valorPaleteFixo,
    jaFaturadas,
  });

  const items: PreviewItem[] = parcelas.map((p) => {
    const entrega = entregasPorId.get(p.entregaId);
    const cte = ctesPorId.get(p.cteId)!;
    return {
      entregaId: p.entregaId,
      cteId: p.cteId,
      cteNumero: cte.numero,
      cteValorTotal: cte.valorReceber || 0,
      codigoEntrega: entrega.codigo,
      destinatarioRazao: entrega.razaoSocial,
      cidade: entrega.cidade,
      nfs: nfsPorPar.get(`${p.cteId}|${p.entregaId}`) || "",
      quantidadePaletes: entrega.quantidadePaletes || 0,
      dataEntrega: entrega.dataEntrega ? new Date(entrega.dataEntrega).toISOString() : null,
      valorPercentualCTE: p.valorPercentualCTE,
      valorTaxaEntrega: p.valorTaxaEntrega,
      valorPaletizacao: p.valorPaletizacao,
      valorArmazenagem: p.valorArmazenagem,
      valorDiaria: p.valorDiaria,
      valorDescarga: p.valorDescarga,
      subtotal: p.subtotal,
    };
  });

  const totais = {
    valorPercentualCTE: 0,
    valorTaxaEntrega: 0,
    valorPaletizacao: 0,
    valorArmazenagem: 0,
    valorDiarias: 0,
    valorDescarga: 0,
    valorTotal: 0,
    totalCTes: ctes.length,
    totalEntregas: 0,
  };
  for (const it of items) {
    totais.valorPercentualCTE += it.valorPercentualCTE;
    totais.valorTaxaEntrega += it.valorTaxaEntrega;
    totais.valorPaletizacao += it.valorPaletizacao;
    totais.valorArmazenagem += it.valorArmazenagem;
    totais.valorDiarias += it.valorDiaria;
    totais.valorDescarga += it.valorDescarga;
    totais.valorTotal += it.subtotal;
    totais.totalEntregas++;
  }

  return { erro: null, acordo, items, totais };
}

export async function GET(req: NextRequest) {
  try {
    const auth = await requireApi(["ADMIN", "FINANCEIRO"]);
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(req.url);
    const cnpj = searchParams.get("transportadoraCnpj") || "";
    const inicioStr = searchParams.get("inicio");
    const fimStr = searchParams.get("fim");
    if (!cnpj || !inicioStr || !fimStr) {
      return NextResponse.json({ error: "transportadoraCnpj, inicio e fim obrigatórios" }, { status: 400 });
    }
    const inicio = new Date(inicioStr + "T00:00:00.000Z");
    const fim = new Date(fimStr + "T23:59:59.999Z");

    const result = await calcular(cnpj, inicio, fim);
    if (result.erro === "SEM_ACORDO") {
      return NextResponse.json({ error: "Cadastre o acordo dessa transportadora primeiro" }, { status: 404 });
    }
    return NextResponse.json(result);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireApi(["ADMIN", "FINANCEIRO"]);
    if (!auth.ok) return auth.response;

    const body = await req.json();
    const cnpj = String(body.transportadoraCnpj || "").replace(/\D/g, "");
    if (!cnpj || !body.inicio || !body.fim) {
      return NextResponse.json({ error: "transportadoraCnpj, inicio e fim obrigatórios" }, { status: 400 });
    }
    const inicio = new Date(body.inicio + "T00:00:00.000Z");
    const fim = new Date(body.fim + "T23:59:59.999Z");

    const result = await calcular(cnpj, inicio, fim);
    if (result.erro === "SEM_ACORDO") {
      return NextResponse.json({ error: "Cadastre o acordo dessa transportadora primeiro" }, { status: 404 });
    }
    if (result.items.length === 0) {
      return NextResponse.json({ error: "Nenhuma entrega no período" }, { status: 400 });
    }

    // Numero sequencial FT-YYYYMM-NNNN
    const ym = `${inicio.getUTCFullYear()}${String(inicio.getUTCMonth() + 1).padStart(2, "0")}`;
    const countMes = await prisma.faturaTransportadora.count({
      where: { numero: { startsWith: `FT-${ym}-` } },
    });
    const numero = `FT-${ym}-${String(countMes + 1).padStart(4, "0")}`;

    const fatura = await prisma.faturaTransportadora.create({
      data: {
        numero,
        transportadoraCnpj: cnpj,
        transportadoraNome: result.acordo.transportadoraNome,
        dataInicio: inicio,
        dataFim: fim,
        valorPercentualCTE: result.totais.valorPercentualCTE,
        valorTaxaEntrega: result.totais.valorTaxaEntrega,
        valorPaletizacao: result.totais.valorPaletizacao,
        valorArmazenagem: result.totais.valorArmazenagem,
        valorDiarias: result.totais.valorDiarias,
        valorDescarga: result.totais.valorDescarga,
        valorTotal: result.totais.valorTotal,
        observacoes: body.observacoes || null,
        itens: {
          create: result.items.map((it) => ({
            entregaId: it.entregaId,
            cteId: it.cteId,
            cteNumero: it.cteNumero,
            cteValorTotal: it.cteValorTotal,
            codigoEntrega: it.codigoEntrega,
            destinatarioRazao: it.destinatarioRazao,
            cidade: it.cidade,
            nfs: it.nfs,
            quantidadePaletes: it.quantidadePaletes,
            valorPercentualCTE: it.valorPercentualCTE,
            valorTaxaEntrega: it.valorTaxaEntrega,
            valorPaletizacao: it.valorPaletizacao,
            valorArmazenagem: it.valorArmazenagem,
            valorDiaria: it.valorDiaria,
            valorDescarga: it.valorDescarga,
            subtotal: it.subtotal,
          })),
        },
      },
    });

    return NextResponse.json(fatura, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
