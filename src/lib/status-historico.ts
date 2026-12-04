import type { Prisma, PrismaClient, StatusEntrega } from "@prisma/client";

// Grava cada mudanca de status da entrega (EntregaStatusHistorico) para as
// estatisticas medirem o tempo em cada etapa. Nunca derruba a operacao
// principal: se a gravacao falhar, so registra no log.

type Db = PrismaClient | Prisma.TransactionClient;

export type OrigemStatus = "EQUIPE" | "KANBAN" | "ROTA" | "MOTORISTA" | "IMPORTACAO" | "REENTREGA" | "SISTEMA";

export type MudancaStatus = {
  entregaId: string;
  de: StatusEntrega | string | null | undefined;
  para: StatusEntrega | string;
};

/** Status atual das entregas, para registrar depois de um updateMany o que mudou. */
export async function statusAntes(db: Db, where: Prisma.EntregaWhereInput): Promise<{ id: string; status: string }[]> {
  return db.entrega.findMany({ where, select: { id: true, status: true } });
}

/** Atalho: registra a passagem de todas as `antes` para o mesmo status `para`. */
export function mudancasPara(antes: { id: string; status: string }[], para: StatusEntrega | string): MudancaStatus[] {
  return antes.map((e) => ({ entregaId: e.id, de: e.status, para }));
}

export async function registrarStatus(
  db: Db,
  mudancas: MudancaStatus | MudancaStatus[],
  origem: OrigemStatus,
  userId?: string | null,
): Promise<void> {
  const lista = (Array.isArray(mudancas) ? mudancas : [mudancas]).filter((m) => m.para && m.de !== m.para);
  if (!lista.length) return;
  try {
    await db.entregaStatusHistorico.createMany({
      data: lista.map((m) => ({
        entregaId: m.entregaId,
        de: (m.de || null) as StatusEntrega | null,
        para: m.para as StatusEntrega,
        origem,
        userId: userId || null,
      })),
    });
  } catch (e) {
    console.error("Falha ao gravar historico de status:", e);
  }
}
