import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { Intervalo } from "./periodo";

// Pecas de SQL comuns das estatisticas (Postgres).
//
// "Dia" de uma data = a data em UTC (col::date). Agendamento e datas lancadas
// a mao ficam gravados a meia-noite UTC e a entrega da equipe ao meio-dia de
// Brasilia; usar o fuso de Brasilia jogaria as de meia-noite para o dia
// anterior. Medido em 12/2026: essa regra acerta todos os casos comuns.

/** Coluna entre os dias do intervalo (inclusivo). `col` e SQL confiavel (nome de coluna). */
export const noIntervalo = (col: string, i: Intervalo) =>
  Prisma.sql`(${Prisma.raw(col)})::date BETWEEN ${i.inicio}::date AND ${i.fim}::date`;

/** Dias entre duas colunas de data (b - a). */
export const diasEntre = (a: string, b: string) => Prisma.raw(`((${b})::date - (${a})::date)`);

/**
 * Tira a "casca" que a reentrega deixa (status OCORRENCIA, ocorrencias todas
 * resolvidas) — mesma regra de ENTREGA_NAO_ARQUIVADA em ocorrencia-baixa.ts.
 * Espera a entrega com alias `e`.
 */
export const naoArquivada = Prisma.sql`NOT (
  e.status = 'OCORRENCIA'
  AND NOT EXISTS (SELECT 1 FROM "Ocorrencia" o WHERE o."entregaId" = e.id AND NOT o.resolvida)
  AND (
    EXISTS (SELECT 1 FROM "Ocorrencia" o WHERE o."entregaId" = e.id)
    OR NOT EXISTS (SELECT 1 FROM "NotaFiscal" n WHERE n."entregaId" = e.id)
  )
)`;

export const concluida = Prisma.sql`e.status IN ('ENTREGUE', 'FINALIZADO')`;

/** Converte bigint/Decimal do driver em number, recursivamente. */
export function normalizar<T>(v: unknown): T {
  if (typeof v === "bigint") return Number(v) as T;
  if (v && typeof v === "object") {
    if (typeof (v as any).toNumber === "function") return (v as any).toNumber() as T;
    if (v instanceof Date) return v as T;
    if (Array.isArray(v)) return v.map((x) => normalizar(x)) as T;
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, normalizar(x)])) as T;
  }
  return v as T;
}

export async function consultar<T = Record<string, any>>(sql: Prisma.Sql): Promise<T[]> {
  return normalizar<T[]>(await prisma.$queryRaw(sql));
}

/** Arredonda para 1 casa (ou null). */
export const r1 = (v: unknown): number | null =>
  v === null || v === undefined || Number.isNaN(Number(v)) ? null : Math.round(Number(v) * 10) / 10;
