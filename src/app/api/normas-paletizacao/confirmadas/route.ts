import { NextRequest, NextResponse } from "next/server";
import { requireApi } from "@/lib/api-auth";
import { logFromRequest } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { presignGet } from "@/lib/r2";

export const dynamic = "force-dynamic";

// Normas confirmadas pelo conferente na doca, com a foto do palete, para o
// admin aprovar ou corrigir.
export async function GET(req: NextRequest) {
  const auth = await requireApi(["ADMIN", "OPERACIONAL", "FINANCEIRO"]);
  if (!auth.ok) return auth.response;
  const sp = req.nextUrl.searchParams;
  const status = sp.get("status"); // AGUARDANDO | APROVADA | (todas)
  const cliente = (sp.get("cliente") || "").replace(/\D/g, "");
  const fornecedor = (sp.get("fornecedor") || "").replace(/\D/g, "");

  const normas = await prisma.normaPaletizacao.findMany({
    where: {
      origem: "CONFIRMADA",
      ...(cliente ? { clienteCnpj: cliente } : {}),
      ...(fornecedor ? { fornecedorCnpj: fornecedor } : {}),
      ...(status === "AGUARDANDO" ? { revisadaEm: null } : status === "APROVADA" ? { revisadaEm: { not: null } } : {}),
    },
    orderBy: { confirmadaEm: "desc" },
    take: 300,
  });

  const fotoIds = normas.map((n) => n.fotoAnexoId).filter(Boolean) as string[];
  const entregaIds = normas.map((n) => n.entregaConfirmacaoId).filter(Boolean) as string[];
  const fornecedores = Array.from(new Set(normas.map((n) => n.fornecedorCnpj)));
  const [fotos, entregas, nomesForn] = await Promise.all([
    prisma.anexoEntrega.findMany({ where: { id: { in: fotoIds } }, select: { id: true, objectKey: true } }),
    prisma.entrega.findMany({ where: { id: { in: entregaIds } }, select: { id: true, codigo: true, razaoSocial: true, cidade: true } }),
    prisma.produtoCatalogo.findMany({ where: { fornecedorCnpj: { in: fornecedores } }, select: { fornecedorCnpj: true, fornecedorNome: true }, distinct: ["fornecedorCnpj"] }),
  ]);
  const urlFoto = new Map<string, string>();
  await Promise.all(fotos.map(async (f) => urlFoto.set(f.id, await presignGet(f.objectKey, 3600))));
  const entregaPor = new Map(entregas.map((e) => [e.id, e] as [string, typeof e]));
  const nomeForn = new Map(nomesForn.map((f) => [f.fornecedorCnpj, f.fornecedorNome] as [string, string | null]));

  return NextResponse.json({
    normas: normas.map((n) => ({
      ...n,
      fotoUrl: n.fotoAnexoId ? urlFoto.get(n.fotoAnexoId) ?? null : null,
      entrega: n.entregaConfirmacaoId ? entregaPor.get(n.entregaConfirmacaoId) ?? null : null,
      fornecedorNome: nomeForn.get(n.fornecedorCnpj) ?? null,
    })),
  });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireApi(["ADMIN"]);
  if (!auth.ok) return auth.response;
  const body = await req.json().catch(() => ({}));
  const id = String(body.id || "");
  const norma = id ? await prisma.normaPaletizacao.findUnique({ where: { id } }) : null;
  if (!norma || norma.origem !== "CONFIRMADA") return NextResponse.json({ error: "Norma confirmada não encontrada" }, { status: 404 });

  const quem = auth.user.nome || auth.user.email;
  let dados: Record<string, unknown> = { revisadaPor: quem, revisadaEm: new Date() };
  if (body.acao === "corrigir") {
    const lastro = Number(body.lastro);
    const camadas = Number(body.camadas);
    if (!Number.isInteger(lastro) || !Number.isInteger(camadas) || lastro < 1 || camadas < 1 || lastro > 200 || camadas > 50) {
      return NextResponse.json({ error: "Lastro e camadas inválidos" }, { status: 400 });
    }
    dados = { ...dados, lastro, altura: camadas, quantidadeCaixasPalete: lastro * camadas };
  } else if (body.acao !== "aprovar") {
    return NextResponse.json({ error: "Ação inválida" }, { status: 400 });
  }

  const atualizada = await prisma.normaPaletizacao.update({ where: { id }, data: dados });
  await logFromRequest(req, "NORMA_CONFIRMADA", {
    user: { id: auth.user.id, email: auth.user.email, name: auth.user.nome, role: auth.user.role },
    recursoTipo: "norma-paletizacao",
    recursoId: id,
    recursoDesc: `Revisão do admin · ${norma.codigoProduto} · cliente ${norma.clienteCnpj}`,
    detalhes: {
      acao: body.acao,
      antes: { lastro: norma.lastro, camadas: norma.altura, total: norma.quantidadeCaixasPalete },
      depois: { lastro: atualizada.lastro, camadas: atualizada.altura, total: atualizada.quantidadeCaixasPalete },
    },
  });
  return NextResponse.json({ norma: atualizada });
}
