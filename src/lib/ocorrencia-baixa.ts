import type { Prisma, PrismaClient } from "@prisma/client";
import { STATUS_LABELS } from "@/lib/utils";

/**
 * Entrega que ficou so como arquivo de uma tentativa encerrada: status
 * OCORRENCIA e nenhuma ocorrencia em aberto. E a "casca" que a reentrega deixa
 * para tras (as NFs foram para a entrega nova). Some das telas que cobram acao
 * (Entregas, Kanban, Dashboard, sino) e continua no painel de Ocorrencias.
 *
 * Cascas antigas, de antes de a ocorrencia ser gravada junto, nao tem ocorrencia
 * nenhuma: elas contam como arquivo quando tambem nao tem NF.
 */
export const ENTREGA_NAO_ARQUIVADA: Prisma.EntregaWhereInput = {
  NOT: {
    AND: [
      { status: "OCORRENCIA" },
      { ocorrencias: { none: { resolvida: false } } },
      { OR: [{ ocorrencias: { some: {} } }, { notas: { none: {} } }] },
    ],
  },
};

/** Mesma regra de ENTREGA_NAO_ARQUIVADA, para a entrega ja carregada na tela. */
export function entregaArquivada(e: { status: string; ocorrencias?: { resolvida: boolean }[]; notas?: unknown[] }): boolean {
  if (e.status !== "OCORRENCIA") return false;
  const ocorrencias = e.ocorrencias || [];
  if (ocorrencias.some((o) => !o.resolvida)) return false;
  return ocorrencias.length > 0 || (e.notas || []).length === 0;
}

type Cliente = PrismaClient | Prisma.TransactionClient;

/** Marca como resolvidas as ocorrencias em aberto das entregas do filtro. Devolve quantas baixou. */
export async function baixarOcorrenciasAbertas(
  db: Cliente,
  filtroEntrega: Prisma.EntregaWhereInput,
  resolucao: string,
): Promise<number> {
  const r = await db.ocorrencia.updateMany({
    where: { resolvida: false, entrega: filtroEntrega },
    data: { resolvida: true, resolucao, resolvidaEm: new Date() },
  });
  return r.count;
}

/**
 * Texto da baixa automatica quando a entrega muda de status, ou null se a
 * mudanca nao encerra a ocorrencia. Concluir a entrega encerra; sair de
 * OCORRENCIA para qualquer outro status (ex.: "Retomar como Em Rota") tambem.
 */
export function resolucaoAutomatica(statusAnterior: string | null | undefined, statusNovo: string): string | null {
  if (statusNovo === "FINALIZADO") return "Baixa automática — entrega finalizada";
  if (statusNovo === "ENTREGUE") return "Baixa automática — entrega concluída";
  if (statusAnterior === "OCORRENCIA" && statusNovo !== "OCORRENCIA") {
    return `Baixa automática — entrega retomada (${STATUS_LABELS[statusNovo] ?? statusNovo})`;
  }
  return null;
}
