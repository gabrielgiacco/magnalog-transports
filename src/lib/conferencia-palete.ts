/**
 * Contas da conferencia por palete. O item continua contado em caixas
 * (qtdConferida), como na conferencia por codigo; o conferente so informa
 * paletes cheios e as caixas da ponta. Puro (roda na tela e nos testes).
 */

export interface Paletes {
  paletes: number; // paletes cheios
  ponta: number; // caixas do palete incompleto (0 = sem ponta)
}

/** Quebra caixas em paletes cheios + ponta pela norma. Sem norma: tudo na "ponta" (contagem em caixas). */
export function emPaletes(caixas: number, porPalete: number | null | undefined): Paletes {
  const c = Math.max(0, Math.round(caixas || 0));
  if (!porPalete || porPalete <= 0) return { paletes: 0, ponta: c };
  return { paletes: Math.floor(c / porPalete), ponta: c % porPalete };
}

/** Volta para caixas: paletes cheios x norma + ponta. */
export function emCaixas(p: Paletes, porPalete: number | null | undefined): number {
  const paletes = Math.max(0, Math.round(p.paletes || 0));
  const ponta = Math.max(0, Math.round(p.ponta || 0));
  return porPalete && porPalete > 0 ? paletes * porPalete + ponta : ponta;
}

/** "20 paletes + ponta de 32 cx", "3 paletes", "ponta de 10 cx" ou "1.320 cx" (sem norma). */
export function textoPaletes(caixas: number, porPalete: number | null | undefined): string {
  const { paletes, ponta } = emPaletes(caixas, porPalete);
  if (!porPalete) return `${caixas.toLocaleString("pt-BR")} cx`;
  const p = paletes ? `${paletes} palete${paletes > 1 ? "s" : ""}` : "";
  const q = ponta ? `ponta de ${ponta} cx` : "";
  return [p, q].filter(Boolean).join(" + ") || "0 cx";
}

/** Diferenca do contado para o esperado, em caixas e por extenso ("faltam 56 cx (1 palete)"). */
export function textoDiferenca(contado: number, esperado: number, porPalete: number | null | undefined): string | null {
  const d = Math.round(contado - esperado);
  if (d === 0) return null;
  const n = Math.abs(d);
  const extenso = porPalete && n >= porPalete ? ` (${textoPaletes(n, porPalete)})` : "";
  return `${d < 0 ? "faltam" : "sobram"} ${n.toLocaleString("pt-BR")} cx${extenso}`;
}
