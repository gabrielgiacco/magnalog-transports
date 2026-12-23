import { NextRequest, NextResponse } from "next/server";
import { requireApi } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { upsertLancamentoAutomatico, removeLancamentoAutomatico } from "@/lib/financeiro";
import { logFromRequest } from "@/lib/audit";
import { proximoNumeroSequencial } from "@/lib/financeiro/numeracao";
import { validarCtesFatura } from "@/lib/financeiro/fatura-cte";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const auth = await requireApi(["ADMIN", "FINANCEIRO"]);
    if (!auth.ok) return auth.response;
    const session = auth.session;

    const faturas = await prisma.fatura.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        ctes: { select: { id: true, numero: true, valorReceber: true, dataEmissao: true } },
        _count: { select: { ctes: true } },
      },
    });

    return NextResponse.json(faturas);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireApi(["ADMIN", "FINANCEIRO"]);
    if (!auth.ok) return auth.response;
    const session = auth.session;

    const body = await req.json();
    const { cnpj, nomeCliente, cteIds, dataVencimento } = body;

    if (!cnpj || !cteIds?.length) {
      return NextResponse.json({ error: "CNPJ e CT-es são obrigatórios" }, { status: 400 });
    }

    const clienteCnpj = cnpj.replace(/\D/g, "");

    // CT-es precisam existir, estar livres e ser do mesmo tomador (cliente) da fatura
    const ctes = await prisma.cTe.findMany({ where: { id: { in: cteIds } } });
    const erroCtes = validarCtesFatura(clienteCnpj, cteIds, ctes);
    if (erroCtes) return NextResponse.json({ error: erroCtes }, { status: 400 });
    const valorFretes = ctes.reduce((sum, cte) => sum + cte.valorReceber, 0);

    // Numero = maior existente + 1 (contar colide depois de excluir faturas)
    const existentes = await prisma.fatura.findMany({ where: { numero: { startsWith: "FAT-" } }, select: { numero: true } });
    const numero = proximoNumeroSequencial(existentes.map((f) => f.numero), "FAT-", 5);

    const fatura = await prisma.fatura.create({
      data: {
        numero,
        clienteCnpj,
        clienteNome: nomeCliente || "Cliente",
        valorFretes,
        valorTotal: valorFretes,
        dataVencimento: dataVencimento ? new Date(dataVencimento) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        status: "ABERTA",
        ctes: { connect: cteIds.map((id: string) => ({ id })) },
      },
      include: {
        ctes: { select: { id: true, numero: true, valorReceber: true } },
        _count: { select: { ctes: true } },
      },
    });

    const user = session.user as any;
    await logFromRequest(req, "FATURA_CRIADA", {
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
      recursoTipo: "fatura",
      recursoId: fatura.id,
      recursoDesc: `${fatura.numero} · ${fatura.clienteNome}`,
      detalhes: { valor: fatura.valorTotal, ctes: cteIds.length },
    });

    return NextResponse.json(fatura, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireApi(["ADMIN", "FINANCEIRO"]);
    if (!auth.ok) return auth.response;
    const session = auth.session;

    const body = await req.json();
    const data: any = {};
    if (body.status) data.status = body.status;
    if (body.dataVencimento) data.dataVencimento = new Date(body.dataVencimento);
    if (body.observacoes !== undefined) data.observacoes = body.observacoes;
    if (body.dataPagamento !== undefined) data.observacoes = body.observacoes; // legado
    // Cancelada: os CT-es voltam para as pendencias (faturaId = null)
    if (body.status === "CANCELADA") data.ctes = { set: [] };

    const fatura = await prisma.fatura.update({
      where: { id: body.id },
      data,
    });

    const user = session.user as any;
    await logFromRequest(req, "FATURA_EDITADA", {
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
      recursoTipo: "fatura",
      recursoId: fatura.id,
      recursoDesc: `${fatura.numero} · ${fatura.clienteNome}`,
      detalhes: { status: fatura.status, camposAlterados: Object.keys(data) },
    });

    // Sincronização com LancamentoFinanceiro
    if (fatura.status === "PAGA") {
      // Fatura nao guarda data de pagamento: se ja existe lancamento, mantem a data dele
      const existente = await prisma.lancamentoFinanceiro.findFirst({
        where: { origem: "FATURA", faturaId: fatura.id },
        select: { dataPagamento: true },
      });
      const dataPagamento = body.dataPagamento ? new Date(body.dataPagamento) : (existente?.dataPagamento ?? new Date());
      await upsertLancamentoAutomatico({
        origem: "FATURA",
        tipo: "RECEITA",
        descricao: `Fatura ${fatura.numero} · ${fatura.clienteNome}`,
        valor: fatura.valorTotal,
        dataPagamento,
        categoriaNome: "Frete",
        formaPagamento: body.formaPagamento || null,
        favorecido: fatura.clienteNome,
        faturaId: fatura.id,
      });
    } else if (fatura.status === "ABERTA" || fatura.status === "CANCELADA") {
      await removeLancamentoAutomatico("FATURA", { faturaId: fatura.id });
    }

    return NextResponse.json(fatura);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
