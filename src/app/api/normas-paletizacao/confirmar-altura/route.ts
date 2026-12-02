import { NextRequest, NextResponse } from "next/server";
import { requireApi } from "@/lib/api-auth";
import { logFromRequest } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { normalizar } from "@/lib/produto-catalogo";

export const dynamic = "force-dynamic";

const digitos = (v: unknown) => String(v ?? "").replace(/\D/g, "");
const inteiro = (v: unknown, max: number) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= max ? n : null;
};

/**
 * O conferente montou o palete ate a faixa de altura do cliente e informa o
 * que coube. Vira a norma CONFIRMADA daquele SKU para o CNPJ da carga, que
 * nenhum import sobrescreve. A altura da caixa, se medida, vai para o produto
 * e serve de calculo para outros clientes com limite de altura.
 */
export async function POST(req: NextRequest) {
  const auth = await requireApi();
  if (!auth.ok) return auth.response;
  const body = await req.json().catch(() => ({}));

  const entregaId = String(body.entregaId || "");
  const fornecedorCnpj = digitos(body.fornecedorCnpj);
  const codigo = String(body.codigo || "").trim().slice(0, 60);
  const lastro = inteiro(body.lastro, 200);
  const camadas = inteiro(body.camadas, 50);
  const alturaCaixaCm = body.alturaCaixaCm === null || body.alturaCaixaCm === undefined || body.alturaCaixaCm === "" ? null : Number(body.alturaCaixaCm);
  const fotoAnexoId = String(body.fotoAnexoId || "");

  if (!entregaId || fornecedorCnpj.length !== 14 || !codigo) return NextResponse.json({ error: "Produto não identificado" }, { status: 400 });
  if (!lastro || !camadas) return NextResponse.json({ error: "Informe lastro e camadas" }, { status: 400 });
  if (alturaCaixaCm !== null && !(alturaCaixaCm >= 1 && alturaCaixaCm <= 150)) {
    return NextResponse.json({ error: "Altura da caixa entre 1 e 150 cm" }, { status: 400 });
  }
  if (!fotoAnexoId) return NextResponse.json({ error: "A foto do palete é obrigatória" }, { status: 400 });

  const [entrega, foto] = await Promise.all([
    prisma.entrega.findUnique({ where: { id: entregaId }, select: { id: true, codigo: true, cnpj: true, notas: { select: { emitenteCnpj: true, emitenteRazao: true } } } }),
    prisma.anexoEntrega.findUnique({ where: { id: fotoAnexoId }, select: { entregaId: true, tipo: true } }),
  ]);
  if (!entrega) return NextResponse.json({ error: "Entrega não encontrada" }, { status: 404 });
  if (!foto || foto.entregaId !== entregaId || foto.tipo !== "PALETE_ALTURA") {
    return NextResponse.json({ error: "Foto do palete não encontrada nesta carga" }, { status: 400 });
  }
  const nf = entrega.notas.find((n) => digitos(n.emitenteCnpj) === fornecedorCnpj);
  if (!nf) return NextResponse.json({ error: "Este fornecedor não está nesta carga" }, { status: 400 });

  const clienteCnpj = digitos(entrega.cnpj);
  const chave = { clienteCnpj_fornecedorCnpj_codigoProduto: { clienteCnpj, fornecedorCnpj, codigoProduto: codigo } };
  const antes = await prisma.normaPaletizacao.findUnique({ where: chave, select: { lastro: true, altura: true, quantidadeCaixasPalete: true, origem: true } });

  const quem = auth.user.nome || auth.user.email;
  const agora = new Date();
  const descricao = String(body.descricao || "").trim().slice(0, 300) || null;
  const dados = {
    descricao, lastro, altura: camadas, quantidadeCaixasPalete: lastro * camadas, origem: "CONFIRMADA" as const,
    confirmadaPor: quem, confirmadaEm: agora, fotoAnexoId, entregaConfirmacaoId: entregaId, alturaCaixaMedidaCm: alturaCaixaCm,
    revisadaPor: null, revisadaEm: null,
  };
  const ops: any[] = [prisma.normaPaletizacao.upsert({ where: chave, update: dados, create: { clienteCnpj, fornecedorCnpj, codigoProduto: codigo, ...dados } })];
  if (alturaCaixaCm !== null) {
    const altura = { alturaEmpilhadaCm: alturaCaixaCm, alturaOrigem: "MEDIDO_CONFERENTE" as const, alturaConfirmadaPor: quem, alturaConfirmadaEm: agora };
    ops.push(prisma.produtoCatalogo.upsert({
      where: { fornecedorCnpj_codigo: { fornecedorCnpj, codigo } },
      update: altura,
      create: { fornecedorCnpj, fornecedorNome: nf.emitenteRazao, codigo, descricao: descricao || codigo, descricaoNorm: normalizar(descricao || codigo), ...altura },
    }));
  }
  const [norma] = await prisma.$transaction(ops);

  await logFromRequest(req, "NORMA_CONFIRMADA", {
    user: { id: auth.user.id, email: auth.user.email, name: auth.user.nome, role: auth.user.role },
    recursoTipo: "entrega",
    recursoId: entregaId,
    recursoDesc: `${entrega.codigo} · produto ${codigo}`,
    detalhes: { clienteCnpj, fornecedorCnpj, codigo, antes, depois: { lastro, camadas, total: lastro * camadas }, alturaCaixaCm, fotoAnexoId },
  });
  return NextResponse.json({ norma });
}
