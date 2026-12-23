export interface EntregaCobranca {
  quantidadePaletes: number;
  valorArmazenagem: number;
  valorDescarga: number;
  valorDiaria: number;
}

export interface CteCobranca {
  id: string;
  valorReceber: number;
  /** Entregas distintas do CT-e (uma vez cada). */
  entregaIds: string[];
}

export interface ParcelaCobranca {
  entregaId: string;
  cteId: string;
  valorPercentualCTE: number;
  valorTaxaEntrega: number;
  valorPaletizacao: number;
  valorArmazenagem: number;
  valorDiaria: number;
  valorDescarga: number;
  subtotal: number;
}

/**
 * Rateia a cobranca da transportadora por entrega, sem cobrar duas vezes:
 * - percentual do CT-e dividido entre as entregas dele (cada CT-e separado);
 * - taxa de entrega, paletizacao, armazenagem, descarga e diarias so na
 *   primeira vez que a entrega aparece (entrega com dois CT-es);
 * - entrega ja faturada para a transportadora fica de fora.
 */
export function ratearCobrancaTransportadora(p: {
  ctes: CteCobranca[];
  entregas: Map<string, EntregaCobranca>;
  percentualCTE: number;
  taxaEntrega: number;
  valorPaleteFixo: number;
  jaFaturadas: Set<string>;
}): ParcelaCobranca[] {
  const jaCobradas = new Set<string>();
  const parcelas: ParcelaCobranca[] = [];

  for (const cte of p.ctes) {
    const n = cte.entregaIds.length;
    if (n === 0) continue;
    const percentualPorEntrega = ((cte.valorReceber || 0) * (p.percentualCTE / 100)) / n;

    for (const entregaId of cte.entregaIds) {
      const e = p.entregas.get(entregaId);
      if (!e || p.jaFaturadas.has(entregaId)) continue;

      const primeira = !jaCobradas.has(entregaId);
      jaCobradas.add(entregaId);

      const valorTaxaEntrega = primeira ? p.taxaEntrega : 0;
      const valorPaletizacao = primeira ? (e.quantidadePaletes || 0) * p.valorPaleteFixo : 0;
      const valorArmazenagem = primeira ? e.valorArmazenagem || 0 : 0;
      const valorDiaria = primeira ? e.valorDiaria || 0 : 0;
      const valorDescarga = primeira ? e.valorDescarga || 0 : 0;

      parcelas.push({
        entregaId,
        cteId: cte.id,
        valorPercentualCTE: percentualPorEntrega,
        valorTaxaEntrega,
        valorPaletizacao,
        valorArmazenagem,
        valorDiaria,
        valorDescarga,
        subtotal: percentualPorEntrega + valorTaxaEntrega + valorPaletizacao + valorArmazenagem + valorDiaria + valorDescarga,
      });
    }
  }
  return parcelas;
}
