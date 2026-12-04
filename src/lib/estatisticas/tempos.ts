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

export async function tempos(i: Intervalo) {
  // NF emitida pelo embarcador ate chegar no CD (NFs importadas no periodo)
  const nfAteChegada = await distribuicao(
    diasEntre(`n."dataEmissao"`, `e."dataChegada"`), `n."createdAt"`,
    Prisma.sql`FROM "NotaFiscal" n JOIN "Entrega" e ON e.id = n."entregaId"
      WHERE ${noIntervalo(`n."createdAt"`, i)} AND n."dataEmissao" IS NOT NULL AND ${naoArquivada}`,
    0, 15);
  // Chegou no CD ate ter data agendada (entregas que chegaram no periodo)
  const chegadaAteAgenda = await distribuicao(
    diasEntre(`e."dataChegada"`, `e."dataAgendada"`), `e."dataChegada"`,
    Prisma.sql`FROM "Entrega" e WHERE ${noIntervalo(`e."dataChegada"`, i)} AND e."dataAgendada" IS NOT NULL AND ${naoArquivada}`,
    0, 15);
  // Tempo no armazem: chegada ate a entrega (entregues no periodo)
  const armazem = await distribuicao(
    diasEntre(`e."dataChegada"`, `e."dataEntrega"`), `e."dataEntrega"`,
    Prisma.sql`FROM "Entrega" e WHERE ${concluida} AND ${noIntervalo(`e."dataEntrega"`, i)} AND ${naoArquivada}`,
    0, 20);
  // Pontualidade: dia da entrega menos o dia agendado (0 = no dia)
  const pontualidade = await distribuicao(
    diasEntre(`e."dataAgendada"`, `e."dataEntrega"`), `e."dataEntrega"`,
    Prisma.sql`FROM "Entrega" e WHERE ${concluida} AND ${noIntervalo(`e."dataEntrega"`, i)}
      AND e."dataAgendada" IS NOT NULL AND ${naoArquivada}`,
    -3, 5);
  return { nfAteChegada, chegadaAteAgenda, armazem, pontualidade };
}
