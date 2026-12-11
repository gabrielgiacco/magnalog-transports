/**
 * Periodo do filtro de entregas do portal. Puro, datas como "YYYY-MM-DD".
 * Semana: domingo a sabado. Quinzena: dia 1 a 15 e dia 16 ao fim do mes.
 */

export type ModoPeriodo = "semana" | "quinzena";
export type Periodo = { de: string; ate: string; rotulo: string };

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

const data = (iso: string) => new Date(`${iso}T12:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);
const somaDias = (dia: string, n: number) => {
  const d = data(dia);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
};
const ddmm = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;

export function hojeSP(agora: Date = new Date()): string {
  return agora.toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
}

export function periodoDe(modo: ModoPeriodo, ref: string): Periodo {
  if (modo === "semana") {
    const de = somaDias(ref, -data(ref).getUTCDay());
    const ate = somaDias(de, 6);
    return { de, ate, rotulo: `Semana de ${ddmm(de)} a ${ddmm(ate)}/${ate.slice(0, 4)}` };
  }
  const d = data(ref);
  const ano = d.getUTCFullYear();
  const mes = d.getUTCMonth();
  const primeira = d.getUTCDate() <= 15;
  const ultimoDia = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
  const de = iso(new Date(Date.UTC(ano, mes, primeira ? 1 : 16, 12)));
  const ate = iso(new Date(Date.UTC(ano, mes, primeira ? 15 : ultimoDia, 12)));
  return { de, ate, rotulo: `${primeira ? "1ª" : "2ª"} quinzena de ${MESES[mes]}/${ano} (${ddmm(de)} a ${ddmm(ate)})` };
}

/** Periodo anterior (-1) ou seguinte (+1): um dia antes do inicio ou depois do fim cai no vizinho. */
export function deslocar(modo: ModoPeriodo, ref: string, direcao: -1 | 1): string {
  const p = periodoDe(modo, ref);
  return direcao < 0 ? somaDias(p.de, -1) : somaDias(p.ate, 1);
}

export function diaValido(v: string | null): v is string {
  return !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(data(v).getTime());
}
