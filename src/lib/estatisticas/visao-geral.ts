import { Prisma } from "@prisma/client";
import { concluida, consultar, diasEntre, naoArquivada, noIntervalo, r1 } from "./sql";
import { intervaloAnterior, pct, variacao, type Intervalo } from "./periodo";

// Visao geral do periodo: o que foi entregue, se no prazo, quanto ficou no
// armazem, o que entrou e o que deu errado. Campos valor* sao R$ (cortados
// no servidor para quem nao e ADMIN/FINANCEIRO).

async function resumo(i: Intervalo) {
  const [ent] = await consultar(Prisma.sql`
    SELECT count(*) AS concluidas,
      count(*) FILTER (WHERE e."dataAgendada" IS NOT NULL) AS "comAgenda",
      count(*) FILTER (WHERE ${diasEntre(`e."dataAgendada"`, `e."dataEntrega"`)} <= 0) AS "noPrazo",
      count(*) FILTER (WHERE ${diasEntre(`e."dataAgendada"`, `e."dataEntrega"`)} > 0) AS atrasadas,
      avg(${diasEntre(`e."dataAgendada"`, `e."dataEntrega"`)}) FILTER (WHERE ${diasEntre(`e."dataAgendada"`, `e."dataEntrega"`)} > 0) AS "atrasoMedio",
      percentile_cont(0.5) WITHIN GROUP (ORDER BY ${diasEntre(`e."dataChegada"`, `e."dataEntrega"`)}) AS "armazemMediana",
      coalesce(sum(e."pesoTotal"), 0) AS peso,
      coalesce(sum(e."valorFrete"), 0) AS "valorFrete"
    FROM "Entrega" e
    WHERE ${concluida} AND ${noIntervalo(`e."dataEntrega"`, i)} AND ${naoArquivada}`);
  const [entrada] = await consultar(Prisma.sql`
    SELECT (SELECT count(*) FROM "NotaFiscal" n WHERE ${noIntervalo(`n."createdAt"`, i)}) AS nfs,
      (SELECT count(*) FROM "Entrega" e WHERE ${noIntervalo(`e."createdAt"`, i)} AND ${naoArquivada}) AS entregas,
      (SELECT count(*) FROM "Ocorrencia" o WHERE ${noIntervalo(`o."createdAt"`, i)}) AS ocorrencias,
      (SELECT count(*) FROM "Avaria" a WHERE ${noIntervalo(`a."dataOcorrencia"`, i)} AND a.tipo <> 'DEVOLUCAO') AS avarias,
      (SELECT coalesce(sum(a."valorPrejuizo"), 0) FROM "Avaria" a WHERE ${noIntervalo(`a."dataOcorrencia"`, i)} AND a.tipo <> 'DEVOLUCAO') AS "valorPrejuizo"`);
  return {
    concluidas: ent.concluidas,
    comAgenda: ent.comAgenda,
    noPrazo: ent.noPrazo,
    atrasadas: ent.atrasadas,
    pctNoPrazo: pct(ent.noPrazo, ent.comAgenda),
    atrasoMedioDias: r1(ent.atrasoMedio),
    armazemMedianaDias: r1(ent.armazemMediana),
    peso: Math.round(ent.peso),
    valorFrete: Math.round(ent.valorFrete * 100) / 100,
    nfsRecebidas: entrada.nfs,
    entregasRecebidas: entrada.entregas,
    ocorrencias: entrada.ocorrencias,
    avarias: entrada.avarias,
    valorPrejuizo: Math.round(entrada.valorPrejuizo * 100) / 100,
  };
}

type Resumo = Awaited<ReturnType<typeof resumo>>;

async function serieSemanal(i: Intervalo) {
  return consultar<{ semana: string; concluidas: number; noPrazo: number; atrasadas: number }>(Prisma.sql`
    SELECT to_char(date_trunc('week', e."dataEntrega"::date), 'YYYY-MM-DD') AS semana,
      count(*) AS concluidas,
      count(*) FILTER (WHERE ${diasEntre(`e."dataAgendada"`, `e."dataEntrega"`)} <= 0) AS "noPrazo",
      count(*) FILTER (WHERE ${diasEntre(`e."dataAgendada"`, `e."dataEntrega"`)} > 0) AS atrasadas
    FROM "Entrega" e
    WHERE ${concluida} AND ${noIntervalo(`e."dataEntrega"`, i)} AND ${naoArquivada}
    GROUP BY 1 ORDER BY 1`);
}

/** Atrasadas do periodo por motivo do atraso (sem motivo = NAO_INFORMADO). */
async function motivosAtraso(i: Intervalo) {
  return consultar<{ motivo: string; n: number }>(Prisma.sql`
    SELECT coalesce(e."motivoAtraso", 'NAO_INFORMADO') AS motivo, count(*) AS n
    FROM "Entrega" e
    WHERE ${concluida} AND ${noIntervalo(`e."dataEntrega"`, i)} AND ${naoArquivada}
      AND ${diasEntre(`e."dataAgendada"`, `e."dataEntrega"`)} > 0
    GROUP BY 1 ORDER BY 2 DESC`);
}

export async function visaoGeral(i: Intervalo) {
  const atual = await resumo(i);
  const anterior = await resumo(intervaloAnterior(i));
  const comparar = Object.fromEntries(
    (Object.keys(atual) as (keyof Resumo)[]).map((k) => [k, variacao(Number(atual[k]) || 0, Number(anterior[k]) || 0)]),
  );
  return { atual, anterior, variacao: comparar, semanas: await serieSemanal(i), motivosAtraso: await motivosAtraso(i) };
}
