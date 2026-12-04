// Periodo das estatisticas. Datas sempre como "YYYY-MM-DD" (dia inteiro,
// inicio e fim inclusivos). Puro: roda no cliente e no servidor.

export type Intervalo = { inicio: string; fim: string };
export type Preset = "30d" | "90d" | "6m" | "mes" | "mes_anterior" | "personalizado";

export const PRESETS: { valor: Preset; rotulo: string }[] = [
  { valor: "30d", rotulo: "Últimos 30 dias" },
  { valor: "90d", rotulo: "Últimos 90 dias" },
  { valor: "6m", rotulo: "Últimos 6 meses" },
  { valor: "mes", rotulo: "Mês atual" },
  { valor: "mes_anterior", rotulo: "Mês anterior" },
  { valor: "personalizado", rotulo: "Personalizado" },
];

// Primeiro canhoto anexado no sistema: antes disso nao havia o costume de anexar
export const CORTE_CANHOTO_PADRAO = "2026-07-27";

const DIA_MS = 86_400_000;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

const paraMs = (iso: string) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
const deMs = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function somarDias(iso: string, dias: number): string {
  return deMs(paraMs(iso) + dias * DIA_MS);
}

/** Hoje no fuso de Brasilia, como YYYY-MM-DD. */
export function hojeISO(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(agora);
}

export function diasNoIntervalo(i: Intervalo): number {
  return Math.round((paraMs(i.fim) - paraMs(i.inicio)) / DIA_MS) + 1;
}

export function intervaloDoPreset(preset: Exclude<Preset, "personalizado">, agora: Date = new Date()): Intervalo {
  const hoje = hojeISO(agora);
  const mes = hoje.slice(0, 7);
  switch (preset) {
    case "30d": return { inicio: somarDias(hoje, -29), fim: hoje };
    case "90d": return { inicio: somarDias(hoje, -89), fim: hoje };
    case "6m": return { inicio: somarDias(hoje, -182), fim: hoje };
    case "mes": return { inicio: `${mes}-01`, fim: hoje };
    case "mes_anterior": {
      const fim = somarDias(`${mes}-01`, -1);
      return { inicio: `${fim.slice(0, 7)}-01`, fim };
    }
  }
}

/** Periodo de mesmo tamanho imediatamente antes, para comparar. */
export function intervaloAnterior(i: Intervalo): Intervalo {
  const dias = diasNoIntervalo(i);
  return { inicio: somarDias(i.inicio, -dias), fim: somarDias(i.inicio, -1) };
}

/** Valida o que veio na URL. Ate 2 anos; datas reais; inicio <= fim. */
export function validarIntervalo(inicio?: string | null, fim?: string | null): Intervalo | null {
  if (!inicio || !fim || !ISO.test(inicio) || !ISO.test(fim)) return null;
  if (deMs(paraMs(inicio)) !== inicio || deMs(paraMs(fim)) !== fim) return null;
  const i = { inicio, fim };
  const dias = diasNoIntervalo(i);
  return dias >= 1 && dias <= 731 ? i : null;
}

export function dataValida(iso?: string | null): iso is string {
  return !!iso && ISO.test(iso) && deMs(paraMs(iso)) === iso;
}

/** Variacao percentual; null quando nao ha base para comparar. */
export function variacao(atual: number, anterior: number): number | null {
  if (!anterior) return null;
  return Math.round(((atual - anterior) / anterior) * 1000) / 10;
}

export const pct = (parte: number, total: number): number | null =>
  total ? Math.round((parte / total) * 1000) / 10 : null;
