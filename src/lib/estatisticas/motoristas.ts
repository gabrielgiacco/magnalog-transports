import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { concluida, consultar, diasEntre, naoArquivada, noIntervalo, r1 } from "./sql";
import { pct, type Intervalo } from "./periodo";

// Ranking de motoristas no periodo: viagens, entregas, pontualidade,
// ocorrencias, avarias, canhoto e ocupacao do veiculo. Cada consulta agrupa
// por motorista e o resultado e juntado aqui.

type Linha = Record<string, any> & { motoristaId: string };

const atraso = diasEntre(`e."dataAgendada"`, `e."dataEntrega"`);

export async function motoristas(i: Intervalo, corteCanhoto: string) {
  const viagens = await consultar<Linha>(Prisma.sql`
    SELECT r."motoristaId", count(*) AS viagens,
      avg(r."pesoTotal" / nullif(v."capacidadeKg", 0)) AS ocupacao,
      coalesce(sum(r."valorMotorista"), 0) AS "valorRotas"
    FROM "Rota" r LEFT JOIN "Veiculo" v ON v.id = r."veiculoId"
    WHERE ${noIntervalo(`r.data`, i)} AND r.status <> 'CANCELADA' AND r."motoristaId" IS NOT NULL
    GROUP BY 1`);
  const entregas = await consultar<Linha>(Prisma.sql`
    SELECT e."motoristaId", count(*) AS entregas,
      count(*) FILTER (WHERE e."rotaId" IS NULL) AS diretas,
      coalesce(sum(e."pesoTotal"), 0) AS peso,
      count(*) FILTER (WHERE e."dataAgendada" IS NOT NULL) AS "comAgenda",
      count(*) FILTER (WHERE ${atraso} <= 0) AS "noPrazo",
      avg(${atraso}) FILTER (WHERE ${atraso} > 0) AS "atrasoMedio",
      coalesce(sum(e."valorMotorista") FILTER (WHERE e."rotaId" IS NULL), 0) AS "valorDiretas"
    FROM "Entrega" e
    WHERE ${concluida} AND ${noIntervalo(`e."dataEntrega"`, i)} AND ${naoArquivada} AND e."motoristaId" IS NOT NULL
    GROUP BY 1`);
  const complementares = await consultar<Linha>(Prisma.sql`
    SELECT e."motoristaComplId" AS "motoristaId", count(*) AS complementares
    FROM "Entrega" e
    WHERE ${concluida} AND ${noIntervalo(`e."dataEntrega"`, i)} AND ${naoArquivada} AND e."motoristaComplId" IS NOT NULL
    GROUP BY 1`);
  const ocorrencias = await consultar<Linha>(Prisma.sql`
    SELECT e."motoristaId", count(*) AS ocorrencias
    FROM "Ocorrencia" o JOIN "Entrega" e ON e.id = o."entregaId"
    WHERE ${noIntervalo(`o."createdAt"`, i)} AND e."motoristaId" IS NOT NULL
    GROUP BY 1`);
  const avarias = await consultar<Linha>(Prisma.sql`
    SELECT a."motoristaId", count(*) AS avarias, coalesce(sum(a."valorPrejuizo"), 0) AS "valorPrejuizo"
    FROM "Avaria" a
    WHERE ${noIntervalo(`a."dataOcorrencia"`, i)} AND a.tipo <> 'DEVOLUCAO' AND a."motoristaId" IS NOT NULL
    GROUP BY 1`);
  // Canhoto so conta a partir do corte (antes disso nao se anexava)
  const inicioCanhoto = i.inicio > corteCanhoto ? i.inicio : corteCanhoto;
  const canhotos = inicioCanhoto > i.fim ? [] : await consultar<Linha>(Prisma.sql`
    WITH c AS (
      SELECT e.id, e."motoristaId", e."dataEntrega",
        (SELECT min(a."createdAt") FROM "AnexoEntrega" a WHERE a."entregaId" = e.id AND a.tipo = 'CANHOTO') AS anexo
      FROM "Entrega" e
      WHERE ${concluida} AND ${noIntervalo(`e."dataEntrega"`, { inicio: inicioCanhoto, fim: i.fim })}
        AND ${naoArquivada} AND e."motoristaId" IS NOT NULL)
    SELECT "motoristaId", count(*) AS "baseCanhoto", count(anexo) AS "comCanhoto",
      percentile_cont(0.5) WITHIN GROUP (ORDER BY (anexo::date - "dataEntrega"::date)) AS "demoraCanhoto"
    FROM c GROUP BY 1`);

  const porId = new Map<string, Linha>();
  for (const lista of [viagens, entregas, complementares, ocorrencias, avarias, canhotos]) {
    for (const l of lista) porId.set(l.motoristaId, { ...(porId.get(l.motoristaId) || {}), ...l });
  }
  const cadastro = await prisma.motorista.findMany({
    where: { id: { in: Array.from(porId.keys()) } },
    select: { id: true, nome: true, tipo: true },
  });
  const nome = new Map(cadastro.map((m) => [m.id, m] as const));

  const linhas = Array.from(porId.values()).map((l) => ({
    motoristaId: l.motoristaId,
    nome: nome.get(l.motoristaId)?.nome ?? "—",
    tipo: nome.get(l.motoristaId)?.tipo ?? null,
    viagens: l.viagens ?? 0,
    entregas: l.entregas ?? 0,
    diretas: l.diretas ?? 0,
    complementares: l.complementares ?? 0,
    peso: Math.round(l.peso ?? 0),
    pctNoPrazo: pct(l.noPrazo ?? 0, l.comAgenda ?? 0),
    atrasoMedioDias: r1(l.atrasoMedio),
    ocorrencias: l.ocorrencias ?? 0,
    avarias: l.avarias ?? 0,
    pctCanhoto: pct(l.comCanhoto ?? 0, l.baseCanhoto ?? 0),
    demoraCanhotoDias: r1(l.demoraCanhoto),
    ocupacaoPct: l.ocupacao == null ? null : Math.round(l.ocupacao * 100),
    valorMotorista: Math.round(((l.valorRotas ?? 0) + (l.valorDiretas ?? 0)) * 100) / 100,
    valorPrejuizo: Math.round((l.valorPrejuizo ?? 0) * 100) / 100,
  }));
  linhas.sort((a, b) => b.entregas - a.entregas || b.viagens - a.viagens);
  return { corteCanhoto: inicioCanhoto, linhas };
}
