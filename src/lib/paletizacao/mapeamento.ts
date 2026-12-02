// Sugere qual coluna da planilha e qual campo, pelos cabecalhos, e acha a
// linha do cabecalho. O dono confere e corrige na tela; o mapeamento
// confirmado fica salvo por fornecedor + assinatura do cabecalho.

import { normalizarDescricao } from "./descricao";
import type { MapaColunas } from "./planilha";

type Campo = keyof MapaColunas;

const QTD = /\b(CX|CXS|CAIXAS?|QTD|QTDE|UN)\b/;
const PALETE = /PALETE|PALLET|\bPLT\b/;

// Ordem importa: do mais especifico ao mais generico, e cada coluna serve a um
// campo so. "ALTURA CX (CM)" precisa virar caixaAltura antes de "ALTURA" virar
// camadas; "COD PRODUTO" precisa virar codigo antes de "PRODUTO" virar descricao.
const REGRAS: { campo: Campo; teste: (h: string) => boolean }[] = [
  { campo: "caixaAltura", teste: (h) => /ALT/.test(h) && /\bCM\b|\bCX\b|CAIXA|EMB/.test(h) && !PALETE.test(h) },
  { campo: "caixaLargura", teste: (h) => /LARG/.test(h) },
  { campo: "caixaComprimento", teste: (h) => /COMPRIM|\bCOMP\b|PROF/.test(h) },
  { campo: "lastro", teste: (h) => (/LASTRO/.test(h) && !/ALTURA|POR PALETE/.test(h)) || /\b(CX|CXS|CAIXAS?) ?\/? ?(POR )?CAMADA/.test(h) },
  { campo: "total", teste: (h) => /TOTAL/.test(h) || (QTD.test(h) && PALETE.test(h) && !/CAMADA/.test(h)) },
  { campo: "camadas", teste: (h) => /CAMADA|ALTURA|NIVE/.test(h) },
  { campo: "codigo", teste: (h) => /^(COD|CODIGO|CODFAB|SKU|REF|REFERENCIA|MATERIAL|ITEM)\b/.test(h) && !/EAN|DUN|GTIN|BARRA/.test(h) },
  { campo: "descricao", teste: (h) => /DESCR|PRODUTO|NOME/.test(h) },
];

export function sugerirMapa(cabecalho: unknown[]): Partial<MapaColunas> {
  const nomes = cabecalho.map((c) => normalizarDescricao(c === null || c === undefined ? "" : String(c)));
  const usadas = new Set<number>();
  const mapa: Partial<MapaColunas> = {};
  for (const r of REGRAS) {
    const i = nomes.findIndex((h, idx) => !!h && !usadas.has(idx) && r.teste(h));
    if (i >= 0) {
      mapa[r.campo] = i;
      usadas.add(i);
    }
  }
  return mapa;
}

/** Da para ler norma com este mapa: descricao e (lastro + camadas, ou total). */
export function mapaCompleto(m: Partial<MapaColunas>): m is MapaColunas {
  return m.descricao !== undefined && ((m.lastro !== undefined && m.camadas !== undefined) || m.total !== undefined);
}

/** Linha (0-based) que melhor parece cabecalho entre as primeiras; -1 se nenhuma. */
export function acharLinhaCabecalho(matriz: unknown[][], limite = 20): number {
  let melhor = -1;
  let pontos = 0;
  for (let i = 0; i < Math.min(limite, matriz.length); i++) {
    const m = sugerirMapa(matriz[i] || []);
    if (!mapaCompleto(m)) continue;
    const p = Object.keys(m).length;
    if (p > pontos) {
      melhor = i;
      pontos = p;
    }
  }
  return melhor;
}
