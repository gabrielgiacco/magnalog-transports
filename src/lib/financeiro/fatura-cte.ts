export interface CteParaFatura {
  id: string;
  numero: string;
  faturaId: string | null;
  tomadorCnpj: string;
}

const digitos = (s: string) => (s || "").replace(/\D/g, "");

/**
 * Motivo para recusar a fatura, ou null se os CT-es podem entrar nela:
 * precisam existir, estar livres e ter o mesmo tomador (cliente) da fatura.
 */
export function validarCtesFatura(clienteCnpj: string, solicitados: string[], encontrados: CteParaFatura[]): string | null {
  const achados = new Map(encontrados.map((c) => [c.id, c]));
  const cliente = digitos(clienteCnpj);
  for (const id of solicitados) {
    const cte = achados.get(id);
    if (!cte) return "CT-e não encontrado";
    if (cte.faturaId) return `CT-e ${cte.numero} já está em uma fatura`;
    if (digitos(cte.tomadorCnpj) !== cliente) return `CT-e ${cte.numero} tem tomador diferente do cliente da fatura`;
  }
  return null;
}
