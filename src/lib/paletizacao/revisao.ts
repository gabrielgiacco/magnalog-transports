// Linha da tela de revisao do import: o produto da NF, o que casou na
// planilha e a norma final para o cliente. Pura, para rodar igual no servidor
// (previa e gravacao) e no navegador (recalculo ao editar lastro/camadas).

import type { Casamento, Confianca } from "./casar";
import type { Situacao } from "./planilha";
import { NormaResolvida, NumerosNorma, Regra, resolverNorma } from "./regras";

export type NormaExistente = NumerosNorma & { origem: string };

export type LinhaRevisao = {
  codigo: string; // sempre o da NF
  descricao: string;
  naCarga: boolean;
  descricaoPlanilha: string | null;
  origemPlanilha: string | null;
  fonte: "CODIGO" | "DESCRICAO" | null;
  confianca: Confianca;
  situacaoPlanilha: Situacao | null;
  motivoCasamento: string | null;
  lastro: number | null; // norma base, editavel na revisao
  camadas: number | null;
  caixa: { alturaCm: number | null; larguraCm: number | null; comprimentoCm: number | null } | null;
  regra: Regra | null;
  existente: NormaExistente | null;
  alturaEmpilhadaCm: number | null;
  marcada: boolean;
};

/**
 * `muda`: ja existe norma para este cliente e o import vai gravar outro numero
 * por cima dela. Nao e erro, mas o dono precisa ver antes de gravar.
 */
export type Avaliacao = { final: NormaResolvida; revisar: boolean; mantida: boolean; muda: boolean; motivos: string[] };

export function normaBase(l: { lastro: number | null; camadas: number | null }): NumerosNorma | null {
  return l.lastro && l.camadas ? { lastro: l.lastro, camadas: l.camadas, total: l.lastro * l.camadas } : null;
}

export function avaliarLinha(l: LinhaRevisao, alturaPaleteVazioCm: number): Avaliacao {
  const final = resolverNorma({
    base: normaBase(l), regra: l.regra, existente: l.existente, alturaEmpilhadaCm: l.alturaEmpilhadaCm, alturaPaleteVazioCm,
  });
  const mantida = l.existente?.origem === "CONFIRMADA";
  const motivos: string[] = [];
  if (mantida) motivos.push("Confirmada pelo conferente — mantida");
  if (l.confianca === "BAIXA") motivos.push(l.motivoCasamento || "Confiança baixa");
  if (l.situacaoPlanilha === "INVALIDA") motivos.push("Na planilha, total ≠ lastro × camadas");
  if (l.situacaoPlanilha === "SO_TOTAL") motivos.push("A planilha só traz o total por palete");
  if (l.situacaoPlanilha === "CORRIGIDA") motivos.push("Colunas trocadas na planilha, corrigido pela multiplicação");
  if (final.status === "PENDENTE_CONFIRMACAO") motivos.push("Pendente de confirmação do conferente");
  else if (final.status === "SEM_NORMA" && l.confianca !== "BAIXA") motivos.push(final.motivo);

  const revisar = !mantida && (
    l.confianca === "BAIXA" || l.situacaoPlanilha === "INVALIDA" || l.situacaoPlanilha === "SO_TOTAL" || final.status !== "OK"
  );
  const e = l.existente;
  const muda = !!e && !mantida && final.status === "OK" &&
    (e.lastro !== final.lastro || e.camadas !== final.camadas || e.total !== final.total);
  return { final, revisar, mantida, muda, motivos };
}

export function linhaDeCasamento(
  c: Casamento,
  ctx: { naCarga: boolean; regra: Regra | null; existente: NormaExistente | null; alturaEmpilhadaCm: number | null; alturaPaleteVazioCm: number },
): LinhaRevisao {
  const p = c.linha;
  const temCaixa = !!p && !!(p.caixaAlturaCm || p.caixaLarguraCm || p.caixaComprimentoCm);
  const linha: LinhaRevisao = {
    codigo: c.codigo,
    descricao: c.descricao,
    naCarga: ctx.naCarga,
    descricaoPlanilha: p?.descricao ?? null,
    origemPlanilha: p?.origem ?? null,
    fonte: c.fonte,
    confianca: c.confianca,
    situacaoPlanilha: p?.situacao ?? null,
    motivoCasamento: c.motivo,
    // Sem norma valida, mostra o que a planilha dizia para o dono corrigir.
    lastro: c.norma?.lastro ?? p?.lastro ?? null,
    camadas: c.norma?.camadas ?? p?.camadas ?? null,
    caixa: temCaixa ? { alturaCm: p!.caixaAlturaCm, larguraCm: p!.caixaLarguraCm, comprimentoCm: p!.caixaComprimentoCm } : null,
    regra: ctx.regra,
    existente: ctx.existente,
    alturaEmpilhadaCm: ctx.alturaEmpilhadaCm,
    marcada: false,
  };
  const a = avaliarLinha(linha, ctx.alturaPaleteVazioCm);
  // Confianca alta (e media, que e o casamento por tamanho) vem marcada; o que
  // precisa de revisao vem desmarcado e so grava se o dono marcar.
  linha.marcada = !a.revisar && !a.mantida && c.confianca !== "BAIXA";
  return linha;
}
