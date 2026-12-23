/**
 * Embarcador de uma entrega = emitente das NFs (quem contrata o frete e paga).
 * Nao confundir com entrega.cnpj, que e o destinatario da carga.
 */
export interface NotaEmbarcador {
  emitenteCnpj: string;
  emitenteRazao?: string | null;
  valorNota?: number | null;
}

/**
 * Escolhe um emitente por entrega: o de mais NFs; empate decide o maior valor
 * das notas; empate total fica com o primeiro na ordem das notas.
 */
export function escolherEmbarcador(notas: NotaEmbarcador[]): { cnpj: string; nome: string } | null {
  const grupos = new Map<string, { cnpj: string; nome: string; qtd: number; valor: number }>();
  for (const n of notas) {
    const cnpj = (n.emitenteCnpj || "").replace(/\D/g, "");
    if (!cnpj) continue;
    let g = grupos.get(cnpj);
    if (!g) {
      g = { cnpj, nome: n.emitenteRazao || cnpj, qtd: 0, valor: 0 };
      grupos.set(cnpj, g);
    }
    g.qtd += 1;
    g.valor += n.valorNota || 0;
  }

  let melhor: { cnpj: string; nome: string; qtd: number; valor: number } | null = null;
  for (const g of Array.from(grupos.values())) {
    if (!melhor || g.qtd > melhor.qtd || (g.qtd === melhor.qtd && g.valor > melhor.valor)) melhor = g;
  }
  return melhor ? { cnpj: melhor.cnpj, nome: melhor.nome } : null;
}
