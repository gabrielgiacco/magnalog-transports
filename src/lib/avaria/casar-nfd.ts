// Sugere, para cada item da NFD, o produto da avaria a que ele se refere.
// A NFD vem com codigo e descricao DO CLIENTE ("BABYSEC PANTS MEGA XG 20UN"),
// entao o casamento e por semelhanca: tamanho, unidades por pacote, palavras
// (inclusive abreviadas: MGA/MEGA, JBI/JUMBINHO) e quantidade.

import { normalizarDescricao } from "../paletizacao/descricao";

export type ItemNfd = { descricao: string; quantidade: number };
export type ProdutoAvaria = { id: string; descricao: string; quantidadeAvaria: number };
export type Confianca = "ALTA" | "MEDIA";
export type Sugestao = { item: number; produtoId: string | null; confianca: Confianca | null; empate: boolean };

// EG (extra grande) e o mesmo que XG; GG aparece no lugar de G em algumas marcas
const TAMANHOS: Record<string, string> = { RN: "RN", PP: "PP", P: "P", M: "M", G: "G", GG: "G", XG: "XG", EG: "XG", XXG: "XXG", XXXG: "XXXG" };
const TAMANHO_COLADO = /^(XXXG|XXG|XG|EG|GG|RN|PP|P|M|G)(\d+)/;
const SEM_SIGNIFICADO = new Set(["FRALDA", "FRD", "FD", "UN", "CX", "PT", "PC", "IMP", "COM", "C", "S", "A", "E", "DE", "DA", "DO", "B1", "B2"]);

type Feicao = { tamanhos: Set<string>; numeros: Set<number>; palavras: string[] };

export function feicoes(descricao: string): Feicao {
  const tamanhos = new Set<string>();
  const numeros = new Set<number>();
  const palavras: string[] = [];
  const tokens = normalizarDescricao(descricao).split(/[ /]+/).filter(Boolean);
  for (const t of tokens) {
    if (TAMANHOS[t]) { tamanhos.add(TAMANHOS[t]); continue; }
    const colado = t.match(TAMANHO_COLADO);
    if (colado) tamanhos.add(TAMANHOS[colado[1]]);
    for (const n of t.match(/\d+/g) || []) numeros.add(Number(n));
    if (colado || /\d/.test(t)) continue;
    if (t.length >= 2 && !SEM_SIGNIFICADO.has(t)) palavras.push(t);
  }
  return { tamanhos, numeros, palavras };
}

// "MGA" casa com "MEGA", "JBI" com "JUMBINHO", "ULT" com "ULTRA": a mais curta
// e subsequencia da mais longa e as duas comecam com a mesma letra.
export function palavraCasa(a: string, b: string): boolean {
  if (a === b) return true;
  const [curta, longa] = a.length <= b.length ? [a, b] : [b, a];
  if (curta.length < 2 || curta[0] !== longa[0]) return false;
  let i = 0;
  for (const ch of longa) if (ch === curta[i]) i++;
  return i === curta.length;
}

function pontuar(item: Feicao, qtdItem: number, prod: Feicao, qtdProd: number, comuns: Set<string>): number {
  let pontos = 0;
  if (item.tamanhos.size && prod.tamanhos.size) {
    const cruza = Array.from(item.tamanhos).some((t) => prod.tamanhos.has(t));
    pontos += cruza ? 3 : -6;
  }
  for (const n of Array.from(item.numeros)) if (n >= 2 && prod.numeros.has(n)) pontos += 1.5;
  for (const w of item.palavras) {
    if (comuns.has(w)) continue;
    if (prod.palavras.some((p) => palavraCasa(w, p))) pontos += 1;
  }
  if (qtdItem > 0 && qtdProd > 0) {
    if (qtdItem === qtdProd) pontos += 3;
    else if (qtdItem % qtdProd === 0 && prod.numeros.has(qtdItem / qtdProd)) pontos += 2.5;
  }
  return pontos;
}

const MINIMO = 3;
const ALTA = 5;
const FOLGA = 2;

/** Uma sugestao por item da NFD; cada produto e usado no maximo uma vez. */
export function sugerirVinculos(itens: ItemNfd[], produtos: ProdutoAvaria[]): Sugestao[] {
  const fi = itens.map((i) => feicoes(i.descricao));
  const fp = produtos.map((p) => feicoes(p.descricao));
  // Palavra que casa com todos os produtos (marca, "BABYSEC") nao diferencia nada
  const comuns = new Set<string>();
  if (produtos.length > 1) {
    for (const w of fi.flatMap((f) => f.palavras)) {
      if (fp.every((p) => p.palavras.some((x) => palavraCasa(w, x)))) comuns.add(w);
    }
  }
  const matriz = fi.map((f, i) => fp.map((g, j) => pontuar(f, Number(itens[i].quantidade) || 0, g, Number(produtos[j].quantidadeAvaria) || 0, comuns)));

  const sugestoes: Sugestao[] = itens.map((_, i) => ({ item: i, produtoId: null, confianca: null, empate: false }));
  const pares = matriz.flatMap((linha, i) => linha.map((pontos, j) => ({ i, j, pontos })))
    .filter((p) => p.pontos >= MINIMO)
    .sort((a, b) => b.pontos - a.pontos);
  const usados = new Set<number>();
  for (const { i, j, pontos } of pares) {
    if (sugestoes[i].produtoId || usados.has(j)) continue;
    const outros = matriz[i].filter((_, k) => k !== j && !usados.has(k));
    const segundo = outros.length ? Math.max(...outros) : -Infinity;
    if (segundo >= pontos) continue;
    usados.add(j);
    sugestoes[i] = { item: i, produtoId: produtos[j].id, confianca: pontos >= ALTA && pontos - segundo >= FOLGA ? "ALTA" : "MEDIA", empate: false };
  }
  // Sem sugestao porque dois ou mais produtos ficaram igualmente parecidos
  for (const s of sugestoes) {
    if (s.produtoId) continue;
    const melhor = Math.max(...matriz[s.item]);
    s.empate = melhor > 0 && matriz[s.item].filter((p) => p === melhor).length > 1;
  }
  return sugestoes;
}
