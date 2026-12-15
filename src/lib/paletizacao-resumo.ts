/**
 * Paletizacao resumida de uma carga para o checklist de carregamento: por NF
 * e produto (codigo repetido somado), caixas, norma e paletes (inteiros +
 * ponta). Mesma conta da Ficha de Conferencia, sem as colunas de
 * preenchimento. Puro.
 */

export interface ProdutoComNorma {
  codigo: string;
  descricao: string;
  quantidade: number;
  norma: { lastro: number; altura: number; quantidadeCaixasPalete: number } | null;
}

export interface ItemPaletizacao {
  nf: string;
  codigo: string;
  descricao: string;
  caixas: number;
  /** "7 x 8 = 56", ou null quando o produto nao tem norma */
  norma: string | null;
  paletes: number;
  inteiros: number;
  /** caixas da ponta (0 = sem ponta) */
  pontaCaixas: number;
}

/**
 * O XML repete o mesmo codigo em varias linhas da NF: soma as caixas por
 * codigo antes de paletizar (mesma regra de paletesPorNF). Sem codigo, a
 * linha fica separada.
 */
function somarPorCodigo(produtos: ProdutoComNorma[]): ProdutoComNorma[] {
  const porCodigo = new Map<string, ProdutoComNorma>();
  produtos.forEach((p, i) => {
    const chave = p.codigo ? `c:${p.codigo}` : `l:${i}`;
    const atual = porCodigo.get(chave);
    if (atual) atual.quantidade += p.quantidade || 0;
    else porCodigo.set(chave, { ...p, quantidade: p.quantidade || 0 });
  });
  return Array.from(porCodigo.values());
}

export function resumirPaletizacao(nfs: { numero: string; produtos: ProdutoComNorma[] }[]): ItemPaletizacao[] {
  return nfs.flatMap((nf) =>
    somarPorCodigo(nf.produtos).map((p) => {
      const qtd = p.quantidade || 0;
      const porPalete = p.norma?.quantidadeCaixasPalete || 0;
      const inteiros = porPalete ? Math.floor(qtd / porPalete) : 0;
      const pontaCaixas = porPalete ? qtd % porPalete : 0;
      return {
        nf: nf.numero,
        codigo: p.codigo,
        descricao: p.descricao,
        caixas: qtd,
        norma: p.norma && porPalete ? `${p.norma.lastro} x ${p.norma.altura} = ${porPalete}` : null,
        paletes: inteiros + (pontaCaixas > 0 ? 1 : 0),
        inteiros,
        pontaCaixas,
      };
    }),
  );
}

/** "24 (23 int. + ponta 32 cx)", "3 (int.)", "1 (ponta 10 cx)" ou "sem norma". */
export function textoPaletes(i: ItemPaletizacao): string {
  if (!i.norma) return "sem norma";
  if (!i.pontaCaixas) return `${i.paletes} (int.)`;
  return i.inteiros ? `${i.paletes} (${i.inteiros} int. + ponta ${i.pontaCaixas} cx)` : `1 (ponta ${i.pontaCaixas} cx)`;
}
