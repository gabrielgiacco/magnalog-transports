/**
 * Aviso de canhoto nao anexado. Puro (sem Prisma), usavel no client e no server.
 */

/**
 * Antes desta data as entregas nao tinham canhoto digital: ficam como estao, sem aviso.
 * Origem: data do primeiro AnexoEntrega tipo CANHOTO/CANHOTO_DESCARGA no sistema.
 */
export const INICIO_CANHOTO_DIGITAL = "2026-07-27";

export const TIPOS_CANHOTO = ["CANHOTO", "CANHOTO_DESCARGA"];

// Dia civil no fuso de Brasilia. Date ja vem como instante; string "YYYY-MM-DD" e usada como esta.
function diaDe(v: string | Date): string {
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  return new Date(v).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
}

export function canhotoPendente(e: {
  status: string;
  dataEntrega?: string | Date | null;
  dataDevolucaoFabrica?: string | Date | null;
  qtdCanhotos: number;
}): boolean {
  if (e.status !== "ENTREGUE" && e.status !== "FINALIZADO") return false;
  if (!e.dataEntrega) return false;
  if (e.dataDevolucaoFabrica) return false;
  if (diaDe(e.dataEntrega) < INICIO_CANHOTO_DIGITAL) return false;
  return e.qtdCanhotos === 0;
}
