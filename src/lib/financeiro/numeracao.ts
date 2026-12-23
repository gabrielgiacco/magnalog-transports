/**
 * Proximo numero de uma sequencia "PREFIXO-NNNNN": maior existente + 1.
 * Contar registros colide quando alguma fatura foi excluida.
 */
export function proximoNumeroSequencial(numeros: string[], prefixo: string, largura: number): string {
  let maior = 0;
  for (const n of numeros) {
    if (!n.startsWith(prefixo)) continue;
    const sufixo = n.slice(prefixo.length);
    if (!/^\d+$/.test(sufixo)) continue;
    maior = Math.max(maior, parseInt(sufixo, 10));
  }
  return `${prefixo}${String(maior + 1).padStart(largura, "0")}`;
}
