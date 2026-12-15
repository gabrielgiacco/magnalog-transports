/**
 * Periodos dos filtros de data (agendada, entregue): atalhos, rotulo da
 * pilula, dias do calendario e o intervalo para o Prisma. Datas como
 * "AAAA-MM-DD"; "" = lado aberto. Semana de domingo a sabado, como no portal.
 * Puro.
 */

export interface Intervalo { de: string; ate: string }

export const ATALHOS = [
  { id: "hoje", label: "Hoje" },
  { id: "ontem", label: "Ontem" },
  { id: "amanha", label: "Amanhã" },
  { id: "estaSemana", label: "Esta semana" },
  { id: "semanaPassada", label: "Semana passada" },
  { id: "esteMes", label: "Este mês" },
  { id: "mesPassado", label: "Mês passado" },
] as const;

export type AtalhoId = (typeof ATALHOS)[number]["id"];

const ISO = /^\d{4}-\d{2}-\d{2}$/;

const paraData = (iso: string) => new Date(`${iso}T00:00:00Z`);
const paraIso = (d: Date) => d.toISOString().slice(0, 10);

/** Data de hoje no fuso de Sao Paulo. */
export function hojeIso(agora = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(agora);
}

export function somarDias(iso: string, n: number): string {
  const d = paraData(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return paraIso(d);
}

function inicioDaSemana(iso: string): string {
  return somarDias(iso, -paraData(iso).getUTCDay());
}

function mes(iso: string, deslocamento: number): Intervalo {
  const d = paraData(iso);
  const ini = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + deslocamento, 1));
  const fim = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + deslocamento + 1, 0));
  return { de: paraIso(ini), ate: paraIso(fim) };
}

export function periodoDoAtalho(id: AtalhoId, hoje: string): Intervalo {
  const dia = (n: number) => ({ de: somarDias(hoje, n), ate: somarDias(hoje, n) });
  const semana = inicioDaSemana(hoje);
  switch (id) {
    case "hoje": return dia(0);
    case "ontem": return dia(-1);
    case "amanha": return dia(1);
    case "estaSemana": return { de: semana, ate: somarDias(semana, 6) };
    case "semanaPassada": return { de: somarDias(semana, -7), ate: somarDias(semana, -1) };
    case "esteMes": return mes(hoje, 0);
    case "mesPassado": return mes(hoje, -1);
  }
}

/** Qual atalho gera exatamente este intervalo, se algum. */
export function atalhoDoIntervalo(i: Intervalo, hoje: string): AtalhoId | null {
  const a = ATALHOS.find((x) => {
    const p = periodoDoAtalho(x.id, hoje);
    return p.de === i.de && p.ate === i.ate;
  });
  return a ? a.id : null;
}

/** "15/12", e "15/12/25" quando o ano nao e o de hoje. */
function curta(iso: string, hoje: string): string {
  const [a, m, d] = iso.split("-");
  return a === hoje.slice(0, 4) ? `${d}/${m}` : `${d}/${m}/${a.slice(2)}`;
}

/** Texto da pilula: "esta semana", "13/12 – 19/12", "15/12", "desde 13/12". */
export function rotuloIntervalo(i: Intervalo, hoje: string): string {
  const atalho = atalhoDoIntervalo(i, hoje);
  if (atalho) return ATALHOS.find((x) => x.id === atalho)!.label.toLowerCase();
  if (i.de && i.ate) return i.de === i.ate ? curta(i.de, hoje) : `${curta(i.de, hoje)} – ${curta(i.ate, hoje)}`;
  if (i.de) return `desde ${curta(i.de, hoje)}`;
  if (i.ate) return `até ${curta(i.ate, hoje)}`;
  return "";
}

/**
 * Intervalo do Prisma para um campo de data gravado como dia: do inicio do
 * "de" ate antes do dia seguinte ao "ate" (o ultimo dia entra inteiro).
 * Valor fora do formato AAAA-MM-DD e ignorado.
 */
export function filtroDeDia(de?: string | null, ate?: string | null): { gte?: Date; lt?: Date } | null {
  const f: { gte?: Date; lt?: Date } = {};
  if (de && ISO.test(de)) f.gte = paraData(de);
  if (ate && ISO.test(ate)) f.lt = paraData(somarDias(ate, 1));
  return f.gte || f.lt ? f : null;
}

/** Dias do mes para a grade do calendario (domingo primeiro); null = casa vazia. */
export function diasDoMes(ano: number, mes0: number): (string | null)[] {
  const primeiro = new Date(Date.UTC(ano, mes0, 1));
  const total = new Date(Date.UTC(ano, mes0 + 1, 0)).getUTCDate();
  const vazios: null[] = Array.from({ length: primeiro.getUTCDay() }, () => null);
  const dias = Array.from({ length: total }, (_, k) => paraIso(new Date(Date.UTC(ano, mes0, k + 1))));
  return [...vazios, ...dias];
}

/** Segundo clique no calendario: fecha o intervalo, trocando se veio antes. */
export function fecharIntervalo(inicio: string, clique: string): Intervalo {
  return clique < inicio ? { de: clique, ate: inicio } : { de: inicio, ate: clique };
}
