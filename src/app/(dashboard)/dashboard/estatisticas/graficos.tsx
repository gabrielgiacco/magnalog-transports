"use client";
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

// Graficos das estatisticas, no visual do Dashboard (recharts).

export const fmtNum = (v: number | null | undefined, casas = 0) =>
  v === null || v === undefined ? "—" : new Intl.NumberFormat("pt-BR", { maximumFractionDigits: casas }).format(v);
export const fmtBRL = (v: number | null | undefined) =>
  v === null || v === undefined ? "—" : new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(v);
export const fmtDias = (v: number | null | undefined) => (v === null || v === undefined ? "—" : `${fmtNum(v, 1)} d`);

const TOOLTIP = {
  contentStyle: { background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 10, fontSize: 12 },
  labelStyle: { color: "var(--text2)" },
  cursor: { fill: "rgba(148,163,184,.08)" },
};
const EIXO = { tick: { fontSize: 11, fill: "var(--text3)" }, axisLine: false, tickLine: false };

/** Barras por quantidade de dias; as pontas viram "≤ min" e "≥ max". `onBarra` torna a barra clicavel. */
export function Histograma({ dados, min, max, cor = "#3b82f6", corDe, onBarra }: {
  dados: { dias: number; n: number }[];
  min: number;
  max: number;
  cor?: string;
  corDe?: (dias: number) => string;
  onBarra?: (dias: number, rotulo: string) => void;
}) {
  const porDia = new Map(dados.map((d) => [d.dias, d.n]));
  const barras = [];
  for (let d = min; d <= max; d++) {
    const rotulo = d === min && min < 0 ? `≤${d}` : d === max ? `${d}+` : String(d);
    barras.push({ rotulo, dias: d, n: porDia.get(d) ?? 0 });
  }
  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={barras} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
        <XAxis dataKey="rotulo" {...EIXO} />
        <YAxis allowDecimals={false} {...EIXO} />
        <Tooltip {...TOOLTIP} itemStyle={{ color: "var(--text)" }}
          formatter={(v: number) => [fmtNum(v), "entregas"]} labelFormatter={(l) => `${l} dia(s)`} />
        <Bar dataKey="n" radius={[4, 4, 0, 0]} cursor={onBarra ? "pointer" : undefined}
          onClick={onBarra ? (b: any) => b?.payload?.n && onBarra(b.payload.dias, b.payload.rotulo) : undefined}>
          {barras.map((b) => <Cell key={b.dias} fill={corDe ? corDe(b.dias) : cor} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Concluidas por semana, separando no prazo e atrasadas. `onSemana` torna a semana clicavel. */
export function SerieSemanal({ dados, onSemana }: {
  dados: { semana: string; concluidas: number; noPrazo: number; atrasadas: number }[];
  onSemana?: (semana: string, rotulo: string) => void;
}) {
  const linhas = dados.map((d) => ({
    ...d,
    semRotulo: new Date(d.semana + "T12:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }),
    semAgenda: Math.max(d.concluidas - d.noPrazo - d.atrasadas, 0),
  }));
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={linhas} margin={{ top: 4, right: 4, left: -18, bottom: 0 }} style={onSemana ? { cursor: "pointer" } : undefined}
        onClick={onSemana ? (st: any) => {
          const p = st?.activePayload?.[0]?.payload;
          if (p?.atrasadas || p?.semAgenda) onSemana(p.semana, p.semRotulo);
        } : undefined}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="semRotulo" {...EIXO} />
        <YAxis allowDecimals={false} {...EIXO} />
        <Tooltip {...TOOLTIP} labelFormatter={(l) => `Semana de ${l}`} />
        <Legend wrapperStyle={{ fontSize: 11 }} />
        <Bar dataKey="noPrazo" name="No prazo" stackId="a" fill="#00d084" />
        <Bar dataKey="atrasadas" name="Atrasadas" stackId="a" fill="#ff4d4f" />
        <Bar dataKey="semAgenda" name="Sem agendamento" stackId="a" fill="#737373" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Mediana por mes de varias series (uma linha cada). */
export function EvolucaoMensal({ series }: { series: { nome: string; cor: string; meses: { mes: string; mediana: number | null }[] }[] }) {
  const meses = Array.from(new Set(series.flatMap((s) => s.meses.map((m) => m.mes)))).sort();
  const linhas = meses.map((mes) => {
    const l: Record<string, any> = { mes: `${mes.slice(5)}/${mes.slice(2, 4)}` };
    for (const s of series) l[s.nome] = s.meses.find((m) => m.mes === mes)?.mediana ?? null;
    return l;
  });
  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart data={linhas} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="mes" {...EIXO} />
        <YAxis {...EIXO} />
        <Tooltip {...TOOLTIP} formatter={(v: number, n: string) => [fmtDias(v), n]} />
        <Legend wrapperStyle={{ fontSize: 11 }} />
        {series.map((s) => <Line key={s.nome} type="monotone" dataKey={s.nome} stroke={s.cor} strokeWidth={2} dot={false} connectNulls />)}
      </LineChart>
    </ResponsiveContainer>
  );
}
