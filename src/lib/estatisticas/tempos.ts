import { Prisma } from "@prisma/client";
import { concluida, consultar, diasEntre, naoArquivada, noIntervalo, r1 } from "./sql";
import type { Intervalo } from "./periodo";

// Tempos da operacao, em dias: distribuicao (histograma), mediana, p90 e a
// evolucao mensal da mediana. Em dias porque a entrega lancada pela equipe so
// tem a data, sem hora.

export type Distribuicao = {
  n: number;
  mediana: number | null;
  p90: number | null;
  media: number | null;
  histograma: { dias: number; n: number }[];
  meses: { mes: string; mediana: number | null; n: number }[];
};

/**
 * `dias` e a expressao em dias; `ref` a data que define o mes; `de` o FROM/WHERE.
 * O histograma junta as pontas em `min` e `max` ("ate -3", "5 ou mais").
 */
async function distribuicao(dias: Prisma.Sql, ref: string, de: Prisma.Sql, min: number, max: number): Promise<Distribuicao> {
  const [r] = await consultar(Prisma.sql`
    WITH d AS (SELECT ${dias} AS dias, (${Prisma.raw(ref)})::date AS ref ${de})
    SELECT (SELECT count(*) FROM d WHERE dias IS NOT NULL) AS n,
      (SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY dias) FROM d) AS mediana,
      (SELECT percentile_cont(0.9) WITHIN GROUP (ORDER BY dias) FROM d) AS p90,
      (SELECT avg(dias) FROM d) AS media,
      (SELECT coalesce(json_agg(h ORDER BY h.dias), '[]') FROM (
        SELECT least(greatest(dias, ${min}), ${max}) AS dias, count(*) AS n FROM d WHERE dias IS NOT NULL GROUP BY 1
      ) h) AS histograma,
      (SELECT coalesce(json_agg(m ORDER BY m.mes), '[]') FROM (
        SELECT to_char(ref, 'YYYY-MM') AS mes, percentile_cont(0.5) WITHIN GROUP (ORDER BY dias) AS mediana, count(*) AS n
        FROM d WHERE dias IS NOT NULL GROUP BY 1
      ) m) AS meses`);
  return {
    n: r.n,
    mediana: r1(r.mediana),
    p90: r1(r.p90),
    media: r1(r.media),
    histograma: r.histograma,
    meses: (r.meses as any[]).map((m) => ({ ...m, mediana: r1(m.mediana) })),
  };
}

/**
 * Os quatro tempos. `a` e `b` sao as datas (dias = b - a), `ref` a data que
 * define o mes e `de` o FROM/WHERE. Exportado para o detalhe de uma barra
 * usar exatamente o mesmo recorte.
 */
export const TEMPOS_DEF = {
  // NF emitida pelo embarcador ate chegar no CD (NFs importadas no periodo)
  nfAteChegada: {
    a: `n."dataEmissao"`, b: `e."dataChegada"`, ref: `n."createdAt"`, min: 0, max: 15, porNf: true,
    de: (i: Intervalo) => Prisma.sql`FROM "NotaFiscal" n JOIN "Entrega" e ON e.id = n."entregaId"
      WHERE ${noIntervalo(`n."createdAt"`, i)} AND n."dataEmissao" IS NOT NULL AND ${naoArquivada}`,
  },
  // Chegou no CD ate ter data agendada (entregas que chegaram no periodo)
  chegadaAteAgenda: {
    a: `e."dataChegada"`, b: `e."dataAgendada"`, ref: `e."dataChegada"`, min: 0, max: 15, porNf: false,
    de: (i: Intervalo) => Prisma.sql`FROM "Entrega" e
      WHERE ${noIntervalo(`e."dataChegada"`, i)} AND e."dataAgendada" IS NOT NULL AND ${naoArquivada}`,
  },
  // Tempo no armazem: chegada ate a entrega (entregues no periodo)
  armazem: {
    a: `e."dataChegada"`, b: `e."dataEntrega"`, ref: `e."dataEntrega"`, min: 0, max: 20, porNf: false,
    de: (i: Intervalo) => Prisma.sql`FROM "Entrega" e
      WHERE ${concluida} AND ${noIntervalo(`e."dataEntrega"`, i)} AND ${naoArquivada}`,
  },
  // Pontualidade: dia da entrega menos o dia agendado (0 = no dia)
  pontualidade: {
    a: `e."dataAgendada"`, b: `e."dataEntrega"`, ref: `e."dataEntrega"`, min: -3, max: 5, porNf: false,
    de: (i: Intervalo) => Prisma.sql`FROM "Entrega" e WHERE ${concluida} AND ${noIntervalo(`e."dataEntrega"`, i)}
      AND e."dataAgendada" IS NOT NULL AND ${naoArquivada}`,
  },
};
export type ChaveTempo = keyof typeof TEMPOS_DEF;

export async function tempos(i: Intervalo) {
  const r: Partial<Record<ChaveTempo, Distribuicao>> = {};
  // Em sequencia: o pool do banco e pequeno
  for (const k of Object.keys(TEMPOS_DEF) as ChaveTempo[]) {
    const t = TEMPOS_DEF[k];
    r[k] = await distribuicao(diasEntre(t.a, t.b), t.ref, t.de(i), t.min, t.max);
  }
  return r as Record<ChaveTempo, Distribuicao>;
}
