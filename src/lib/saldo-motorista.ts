// Saldo a pagar ao motorista terceiro (acerto). Fórmula única, usada em
// entregas, rotas e financeiro:
//
//   saldo = valorMotorista − adiantamentoMotorista − valorSaida − descontosMotorista
//
// A descarga NÃO entra: é reembolso da MAGNA LOG (a empresa paga e a
// transportadora reembolsa via faturamento). Campos nulos contam como 0.

export type SaldoMotoristaInput = {
  valorMotorista?: number | null;
  adiantamentoMotorista?: number | null;
  valorSaida?: number | null;
  descontosMotorista?: number | null;
};

export function calcularSaldoMotorista(v: SaldoMotoristaInput): number {
  return (v.valorMotorista ?? 0) - (v.adiantamentoMotorista ?? 0) - (v.valorSaida ?? 0) - (v.descontosMotorista ?? 0);
}
