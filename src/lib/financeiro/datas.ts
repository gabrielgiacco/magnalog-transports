// Datas do financeiro (painel, DRE, fluxo de caixa). Convencao unica:
// - Data so-data (input type=date) e gravada a meia-noite UTC. O dia civil de um
//   registro e o dia UTC da data gravada; por isso inicioMes/fimMes (UTC) ja
//   cortam o mes certo.
// - "Hoje" e o dia civil de Sao Paulo agora, codificado do mesmo jeito: a
//   meia-noite UTC desse dia. O servidor (Vercel) roda em UTC, entao nao usar
//   o relogio local para isso.
// Modulo puro (sem Prisma): testado em tests/financeiro/datas.test.ts.

const TZ_FINANCEIRO = "America/Sao_Paulo";
const DIA_MS = 24 * 60 * 60 * 1000;

export interface DataCivil {
  ano: number;
  mes: number;
  dia: number;
}

/** Dia civil de Sao Paulo no instante informado. */
export function dataCivilSP(agora: Date): DataCivil {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ_FINANCEIRO, year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(agora);
  const valor = (tipo: string) => Number(partes.find((p) => p.type === tipo)?.value);
  return { ano: valor("year"), mes: valor("month"), dia: valor("day") };
}

/** Inicio do dia civil de Sao Paulo (meia-noite UTC desse dia). E o "hoje" dos filtros. */
export function inicioDiaSP(agora: Date = new Date()): Date {
  const { ano, mes, dia } = dataCivilSP(agora);
  return new Date(Date.UTC(ano, mes - 1, dia));
}

/** Inicio do dia civil seguinte ao de hoje em Sao Paulo: fronteira exclusiva de "ja pago ate hoje". */
export function inicioAmanhaSP(agora: Date = new Date()): Date {
  return new Date(inicioDiaSP(agora).getTime() + DIA_MS);
}

/** Mes civil de Sao Paulo no instante informado (ano e mes de 1 a 12). */
export function mesCivilSP(agora: Date = new Date()): { ano: number; mes: number } {
  const { ano, mes } = dataCivilSP(agora);
  return { ano, mes };
}
