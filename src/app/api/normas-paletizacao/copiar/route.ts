import { NextRequest, NextResponse } from "next/server";
import { requireApi } from "@/lib/api-auth";
import { logFromRequest } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const digitos = (v: unknown) => String(v ?? "").replace(/\D/g, "");

// Copia as normas de uma filial para outra da mesma empresa. Norma confirmada
// pelo conferente no destino fica como esta. Norma confirmada na origem chega
// no destino como MANUAL: o numero veio de gente, mas o palete nao foi montado
// la.
export async function POST(req: NextRequest) {
  const auth = await requireApi(["ADMIN", "OPERACIONAL", "FINANCEIRO"]);
  if (!auth.ok) return auth.response;
  const body = await req.json().catch(() => ({}));
  const origemCnpj = digitos(body.origemCnpj);
  const destinoCnpj = digitos(body.destinoCnpj);
  const fornecedorCnpj = digitos(body.fornecedorCnpj);

  if (origemCnpj.length !== 14 || destinoCnpj.length !== 14 || origemCnpj === destinoCnpj) {
    return NextResponse.json({ error: "Escolha CNPJs de origem e destino diferentes" }, { status: 400 });
  }
  if (origemCnpj.slice(0, 8) !== destinoCnpj.slice(0, 8)) {
    return NextResponse.json({ error: "Só copia entre filiais da mesma empresa (mesma raiz de CNPJ)" }, { status: 400 });
  }

  const filtroForn = fornecedorCnpj ? { fornecedorCnpj } : {};
  const [origem, destino] = await Promise.all([
    prisma.normaPaletizacao.findMany({ where: { clienteCnpj: origemCnpj, ...filtroForn } }),
    prisma.normaPaletizacao.findMany({ where: { clienteCnpj: destinoCnpj, ...filtroForn, origem: "CONFIRMADA" }, select: { fornecedorCnpj: true, codigoProduto: true } }),
  ]);
  if (origem.length === 0) return NextResponse.json({ error: "A origem não tem normas para copiar" }, { status: 400 });

  const confirmadas = new Set(destino.map((d) => `${d.fornecedorCnpj}|${d.codigoProduto}`));
  const copiar = origem.filter((n) => !confirmadas.has(`${n.fornecedorCnpj}|${n.codigoProduto}`));

  await prisma.$transaction(copiar.map((n) => {
    const dados = {
      descricao: n.descricao, embalagem: n.embalagem, lastro: n.lastro, altura: n.altura,
      quantidadeCaixasPalete: n.quantidadeCaixasPalete, origem: n.origem === "CONFIRMADA" ? "MANUAL" as const : n.origem,
      revisadaPor: null, revisadaEm: null,
    };
    return prisma.normaPaletizacao.upsert({
      where: { clienteCnpj_fornecedorCnpj_codigoProduto: { clienteCnpj: destinoCnpj, fornecedorCnpj: n.fornecedorCnpj, codigoProduto: n.codigoProduto } },
      update: dados,
      create: { clienteCnpj: destinoCnpj, fornecedorCnpj: n.fornecedorCnpj, codigoProduto: n.codigoProduto, ...dados },
    });
  }));

  const resultado = { copiadas: copiar.length, confirmadasMantidas: origem.length - copiar.length };
  await logFromRequest(req, "NORMA_COPIADA", {
    user: { id: auth.user.id, email: auth.user.email, name: auth.user.nome, role: auth.user.role },
    recursoTipo: "norma-paletizacao",
    recursoId: destinoCnpj,
    recursoDesc: `Normas ${origemCnpj} → ${destinoCnpj}`,
    detalhes: { origemCnpj, destinoCnpj, fornecedorCnpj: fornecedorCnpj || "todos", ...resultado },
  });
  return NextResponse.json(resultado);
}
