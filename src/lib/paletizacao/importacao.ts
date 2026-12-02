// Lado servidor do import de normas: monta a previa (nada grava) e grava o
// que o dono aprovou. A regra de negocio esta nos modulos puros ao lado; aqui
// so se busca e se grava.

import type { OrigemNorma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { parseNFProducts } from "@/lib/nf-produtos";
import { normalizar } from "@/lib/produto-catalogo";
import { casarProdutos, ProdutoParaCasar } from "./casar";
import { decimalPositivo, inteiroPositivo, LinhaPlanilha, prepararNormas } from "./planilha";
import { escolherRegra, raizCnpj, Regra, resolverNorma } from "./regras";
import { linhaDeCasamento, LinhaRevisao, NormaExistente } from "./revisao";

export const digitos = (v: unknown) => String(v ?? "").replace(/\D/g, "");
const texto = (v: unknown, max = 300) => String(v ?? "").trim().slice(0, max);

/** Linha vinda do navegador: so confia no formato depois de passar por aqui. */
export function sanitizarLinha(x: any): LinhaPlanilha | null {
  if (!x || typeof x !== "object") return null;
  const descricao = texto(x.descricao);
  const codigo = texto(x.codigo, 60) || null;
  if (!descricao && !codigo) return null;
  return {
    origem: texto(x.origem, 200), codigo, descricao,
    lastro: inteiroPositivo(x.lastro), camadas: inteiroPositivo(x.camadas), total: inteiroPositivo(x.total),
    caixaAlturaCm: decimalPositivo(x.caixaAlturaCm), caixaLarguraCm: decimalPositivo(x.caixaLarguraCm),
    caixaComprimentoCm: decimalPositivo(x.caixaComprimentoCm),
  };
}

export async function contextoCliente(clienteCnpj: string, fornecedorCnpj: string): Promise<{ regra: Regra | null; alturaPaleteVazioCm: number }> {
  const [regras, config] = await Promise.all([
    prisma.regraPaletizacaoCliente.findMany({ where: { clienteCnpjRaiz: raizCnpj(clienteCnpj) } }),
    prisma.configuracaoEmpresa.findUnique({ where: { id: "default" }, select: { alturaPaleteVazioCm: true } }),
  ]);
  return { regra: escolherRegra(regras, clienteCnpj, fornecedorCnpj), alturaPaleteVazioCm: config?.alturaPaleteVazioCm ?? 15 };
}

/** Produtos das NFs daquele fornecedor dentro da carga. */
async function produtosDaCarga(entregaId: string, fornecedorCnpj: string): Promise<ProdutoParaCasar[]> {
  const notas = await prisma.notaFiscal.findMany({ where: { entregaId }, select: { emitenteCnpj: true, xmlOriginal: true } });
  const vistos = new Set<string>();
  const produtos: ProdutoParaCasar[] = [];
  for (const nf of notas) {
    if (digitos(nf.emitenteCnpj) !== fornecedorCnpj) continue;
    for (const p of parseNFProducts(nf.xmlOriginal).produtos) {
      const codigo = String(p.codigo || "").trim();
      if (!codigo || vistos.has(codigo)) continue;
      vistos.add(codigo);
      produtos.push({ codigo, descricao: p.descricao });
    }
  }
  return produtos;
}

const paraExistente = (n: { lastro: number; altura: number; quantidadeCaixasPalete: number; origem: string }): NormaExistente =>
  ({ lastro: n.lastro, camadas: n.altura, total: n.quantidadeCaixasPalete, origem: n.origem });

export async function montarPrevia(input: { fornecedorCnpj: string; clienteCnpj: string; entregaId: string | null; linhas: LinhaPlanilha[] }) {
  const forn = digitos(input.fornecedorCnpj);
  const cli = digitos(input.clienteCnpj);
  const [catalogo, daCarga, existentes, ctx] = await Promise.all([
    prisma.produtoCatalogo.findMany({ where: { fornecedorCnpj: forn }, select: { codigo: true, descricao: true, alturaEmpilhadaCm: true } }),
    input.entregaId ? produtosDaCarga(input.entregaId, forn) : Promise.resolve([] as ProdutoParaCasar[]),
    prisma.normaPaletizacao.findMany({
      where: { clienteCnpj: cli, fornecedorCnpj: forn },
      select: { codigoProduto: true, lastro: true, altura: true, quantidadeCaixasPalete: true, origem: true },
    }),
    contextoCliente(cli, forn),
  ]);

  // Catalogo + o que esta na carga e ainda nao foi indexado.
  const produtos: ProdutoParaCasar[] = catalogo.map((c) => ({ codigo: c.codigo, descricao: c.descricao }));
  const noCatalogo = new Set(produtos.map((p) => p.codigo));
  for (const p of daCarga) if (!noCatalogo.has(p.codigo)) produtos.push(p);
  const naCarga = new Set(daCarga.map((p) => p.codigo));

  const existentePor = new Map(existentes.map((e) => [e.codigoProduto, paraExistente(e)] as [string, NormaExistente]));
  const alturaPor = new Map(catalogo.map((c) => [c.codigo, c.alturaEmpilhadaCm] as [string, number | null]));

  const linhas: LinhaRevisao[] = casarProdutos(produtos, prepararNormas(input.linhas)).map((c) => linhaDeCasamento(c, {
    naCarga: naCarga.has(c.codigo),
    regra: ctx.regra,
    existente: existentePor.get(c.codigo) ?? null,
    alturaEmpilhadaCm: alturaPor.get(c.codigo) ?? null,
    alturaPaleteVazioCm: ctx.alturaPaleteVazioCm,
  }));
  return { linhas, regra: ctx.regra, alturaPaleteVazioCm: ctx.alturaPaleteVazioCm };
}

export type ItemGravar = {
  codigo: string;
  descricao: string;
  lastro: number;
  camadas: number;
  fonte: "CODIGO" | "DESCRICAO" | null;
  descricaoPlanilha: string | null;
  caixa: { alturaCm: number | null; larguraCm: number | null; comprimentoCm: number | null } | null;
  revisada: boolean; // estava em "Revisar" ou foi editada na tela
};

export type Mapeamento = { assinatura: string; nome: string | null; linhaCabecalho: number; colunas: Record<string, number> };

export function sanitizarItem(x: any): ItemGravar | null {
  const lastro = inteiroPositivo(x?.lastro);
  const camadas = inteiroPositivo(x?.camadas);
  const codigo = texto(x?.codigo, 60);
  if (!codigo || !lastro || !camadas) return null;
  const c = x.caixa;
  return {
    codigo, lastro, camadas,
    descricao: texto(x.descricao),
    fonte: x.fonte === "CODIGO" || x.fonte === "DESCRICAO" ? x.fonte : null,
    descricaoPlanilha: texto(x.descricaoPlanilha) || null,
    caixa: c ? { alturaCm: decimalPositivo(c.alturaCm), larguraCm: decimalPositivo(c.larguraCm), comprimentoCm: decimalPositivo(c.comprimentoCm) } : null,
    revisada: !!x.revisada,
  };
}

/**
 * Grava a base no produto e a norma final em cada CNPJ alvo. Norma CONFIRMADA
 * pelo conferente nunca e sobrescrita. Tudo numa transacao so.
 */
export async function gravarImportacao(input: {
  fornecedorCnpj: string; clienteCnpj: string; cnpjsAlvo: string[]; itens: ItemGravar[]; mapeamentos: Mapeamento[];
}) {
  const forn = digitos(input.fornecedorCnpj);
  const cli = digitos(input.clienteCnpj);
  // So filiais do proprio cliente: a regra e por raiz e a escolha e por raiz.
  const alvos = Array.from(new Set([cli, ...input.cnpjsAlvo.map(digitos)]))
    .filter((c) => c.length === 14 && raizCnpj(c) === raizCnpj(cli));
  const codigos = input.itens.map((i) => i.codigo);

  const [ctx, catalogo, existentes] = await Promise.all([
    contextoCliente(cli, forn),
    prisma.produtoCatalogo.findMany({ where: { fornecedorCnpj: forn, codigo: { in: codigos } }, select: { codigo: true, alturaEmpilhadaCm: true } }),
    prisma.normaPaletizacao.findMany({
      where: { clienteCnpj: { in: alvos }, fornecedorCnpj: forn, codigoProduto: { in: codigos } },
      select: { clienteCnpj: true, codigoProduto: true, lastro: true, altura: true, quantidadeCaixasPalete: true, origem: true },
    }),
  ]);
  const alturaPor = new Map(catalogo.map((c) => [c.codigo, c.alturaEmpilhadaCm] as [string, number | null]));
  const existentePor = new Map(existentes.map((e) => [`${e.clienteCnpj}|${e.codigoProduto}`, paraExistente(e)] as [string, NormaExistente]));

  const conta = { itens: input.itens.length, porCodigo: 0, porDescricao: 0, manuais: 0, revisados: 0, calculadas: 0, confirmadasMantidas: 0, pendentes: 0, normasGravadas: 0 };
  const agora = new Date();
  const ops: any[] = [];

  for (const it of input.itens) {
    if (it.fonte === "CODIGO") conta.porCodigo++;
    else if (it.fonte === "DESCRICAO") conta.porDescricao++;
    else conta.manuais++;
    if (it.revisada) conta.revisados++;

    const base = { lastro: it.lastro, camadas: it.camadas, total: it.lastro * it.camadas };
    const caixa = {
      ...(it.caixa?.alturaCm ? { caixaAlturaCm: it.caixa.alturaCm } : {}),
      ...(it.caixa?.larguraCm ? { caixaLarguraCm: it.caixa.larguraCm } : {}),
      ...(it.caixa?.comprimentoCm ? { caixaComprimentoCm: it.caixa.comprimentoCm } : {}),
    };
    const normaProduto = {
      normaLastro: base.lastro, normaCamadas: base.camadas, normaTotal: base.total, normaFonte: it.fonte ?? "MANUAL",
      normaDescricaoPlanilha: it.descricaoPlanilha, normaAtualizadaEm: agora, ...caixa,
    };
    ops.push(prisma.produtoCatalogo.upsert({
      where: { fornecedorCnpj_codigo: { fornecedorCnpj: forn, codigo: it.codigo } },
      update: normaProduto,
      create: { fornecedorCnpj: forn, codigo: it.codigo, descricao: it.descricao || it.codigo, descricaoNorm: normalizar(it.descricao || it.codigo), ...normaProduto },
    }));

    for (const cnpj of alvos) {
      const r = resolverNorma({
        base, regra: ctx.regra, existente: existentePor.get(`${cnpj}|${it.codigo}`) ?? null,
        alturaEmpilhadaCm: alturaPor.get(it.codigo) ?? null, alturaPaleteVazioCm: ctx.alturaPaleteVazioCm,
      });
      if (r.status !== "OK") { conta.pendentes++; continue; }
      if (r.fonte === "CONFIRMADA") { conta.confirmadasMantidas++; continue; }
      const origem: OrigemNorma = r.fonte === "CALCULADA" ? "CALCULADA_ALTURA"
        : it.fonte === "CODIGO" ? "PLANILHA_CODIGO" : it.fonte === "DESCRICAO" ? "PLANILHA_DESCRICAO" : "MANUAL";
      if (r.fonte === "CALCULADA") conta.calculadas++;
      const dados = { descricao: it.descricao || null, lastro: r.lastro, altura: r.camadas, quantidadeCaixasPalete: r.total, origem, revisadaPor: null, revisadaEm: null };
      ops.push(prisma.normaPaletizacao.upsert({
        where: { clienteCnpj_fornecedorCnpj_codigoProduto: { clienteCnpj: cnpj, fornecedorCnpj: forn, codigoProduto: it.codigo } },
        update: dados,
        create: { clienteCnpj: cnpj, fornecedorCnpj: forn, codigoProduto: it.codigo, ...dados },
      }));
      conta.normasGravadas++;
    }
  }

  for (const m of input.mapeamentos) {
    const dados = { nome: m.nome, linhaCabecalho: m.linhaCabecalho, colunas: m.colunas };
    ops.push(prisma.mapeamentoPlanilhaFornecedor.upsert({
      where: { fornecedorCnpj_assinatura: { fornecedorCnpj: forn, assinatura: m.assinatura } },
      update: dados,
      create: { fornecedorCnpj: forn, assinatura: m.assinatura, ...dados },
    }));
  }

  await prisma.$transaction(ops);
  return { ...conta, alvos };
}
