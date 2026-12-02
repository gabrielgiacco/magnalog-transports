// Le as linhas de uma planilha de norma ja mapeada e valida cada uma. A
// planilha chega como matriz (sheet_to_json com header: 1), lida no navegador.

import { lerTamanho, normalizarDescricao } from "./descricao";

/** Indice da coluna de cada campo. Descricao e obrigatoria. */
export type MapaColunas = {
  codigo?: number;
  descricao: number;
  lastro?: number;
  camadas?: number;
  total?: number;
  caixaAltura?: number;
  caixaLargura?: number;
  caixaComprimento?: number;
};

export type LinhaPlanilha = {
  origem: string; // "arquivo · aba · linha N", para a tela de revisao
  codigo: string | null;
  descricao: string;
  lastro: number | null;
  camadas: number | null;
  total: number | null;
  caixaAlturaCm: number | null;
  caixaLarguraCm: number | null;
  caixaComprimentoCm: number | null;
};

export type Situacao = "OK" | "CORRIGIDA" | "COMPLETADA" | "SO_TOTAL" | "INVALIDA" | "VAZIA";

export type NormaPlanilha = LinhaPlanilha & { descricaoNorm: string; tamanho: string | null; pacotes: number | null; situacao: Situacao };

function numero(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).trim().replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

export function inteiroPositivo(v: unknown): number | null {
  const n = numero(v);
  return n !== null && Number.isInteger(n) && n > 0 ? n : null;
}

export function decimalPositivo(v: unknown): number | null {
  const n = numero(v);
  return n !== null && n > 0 ? n : null;
}

/**
 * Confere total = lastro x camadas. Quando nao fecha, procura entre os tres
 * numeros o que e produto dos outros dois: esse e o total. Lastro e camadas
 * ficam na ordem em que vieram nas colunas, porque a multiplicacao nao diz
 * qual dos dois e qual.
 */
export function validarNorma(lastro: number | null, camadas: number | null, total: number | null) {
  if (lastro && camadas && total) {
    const v = [lastro, camadas, total];
    for (const k of [2, 0, 1]) {
      const [a, b] = v.filter((_, i) => i !== k);
      if (a * b === v[k]) return { lastro: a, camadas: b, total: v[k], situacao: (k === 2 ? "OK" : "CORRIGIDA") as Situacao };
    }
    return { lastro, camadas, total, situacao: "INVALIDA" as Situacao };
  }
  if (lastro && camadas) return { lastro, camadas, total: lastro * camadas, situacao: "OK" as Situacao };
  if (total) return { lastro: null, camadas: null, total, situacao: "SO_TOTAL" as Situacao };
  return { lastro, camadas, total, situacao: "VAZIA" as Situacao };
}

export function normaValida(n: { situacao: Situacao }): boolean {
  return n.situacao === "OK" || n.situacao === "CORRIGIDA" || n.situacao === "COMPLETADA";
}

export function lerLinhas(matriz: unknown[][], mapa: MapaColunas, linhaCabecalho: number, origem: string): LinhaPlanilha[] {
  const linhas: LinhaPlanilha[] = [];
  for (let i = linhaCabecalho + 1; i < matriz.length; i++) {
    const r = matriz[i] || [];
    const cel = (c?: number) => (c === undefined ? undefined : r[c]);
    const descricao = String(cel(mapa.descricao) ?? "").trim();
    const codigo = String(cel(mapa.codigo) ?? "").trim() || null;
    if (!descricao && !codigo) continue;
    linhas.push({
      origem: `${origem} · linha ${i + 1}`,
      codigo,
      descricao,
      lastro: inteiroPositivo(cel(mapa.lastro)),
      camadas: inteiroPositivo(cel(mapa.camadas)),
      total: inteiroPositivo(cel(mapa.total)),
      caixaAlturaCm: decimalPositivo(cel(mapa.caixaAltura)),
      caixaLarguraCm: decimalPositivo(cel(mapa.caixaLargura)),
      caixaComprimentoCm: decimalPositivo(cel(mapa.caixaComprimento)),
    });
  }
  return linhas;
}

/** Identifica o layout: cabecalhos normalizados, sem as celulas vazias do fim. */
export function assinaturaCabecalho(cabecalho: unknown[]): string {
  const nomes = cabecalho.map((c) => normalizarDescricao(c === null || c === undefined ? "" : String(c)));
  while (nomes.length && !nomes[nomes.length - 1]) nomes.pop();
  return nomes.join("|");
}

/**
 * Valida todas as linhas e completa as que so trazem o total com o
 * lastro x camadas de outra linha (outra aba/planilha) do mesmo codigo ou do
 * mesmo tamanho cujo produto da o mesmo total.
 */
export function prepararNormas(linhas: LinhaPlanilha[]): NormaPlanilha[] {
  const normas: NormaPlanilha[] = linhas.map((l) => {
    const t = lerTamanho(l.descricao);
    return {
      ...l,
      ...validarNorma(l.lastro, l.camadas, l.total),
      descricaoNorm: normalizarDescricao(l.descricao),
      tamanho: t?.tamanho ?? null,
      pacotes: t?.pacotes ?? null,
    };
  });
  for (const n of normas) {
    if (n.situacao !== "SO_TOTAL") continue;
    const par = normas.find((o) =>
      o !== n && (o.situacao === "OK" || o.situacao === "CORRIGIDA") && o.total === n.total &&
      ((n.codigo && o.codigo === n.codigo) || (n.tamanho && o.tamanho === n.tamanho)));
    if (par) {
      n.lastro = par.lastro;
      n.camadas = par.camadas;
      n.situacao = "COMPLETADA";
    }
  }
  return normas;
}
