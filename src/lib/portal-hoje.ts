/**
 * Quadro "Suas cargas hoje" do portal do cliente. Puro (sem Prisma).
 *
 * Etapas em andamento mostram o que esta nelas agora, entre o dia que for;
 * as concluidas so o que foi concluido hoje (horario de Brasilia), pelo
 * historico de status. Com canhoto anexado a carga conta como finalizada.
 */

export type GrupoHoje = "EM_SEPARACAO" | "CARREGADO" | "EM_ROTA" | "ENTREGUE" | "FINALIZADA";

export const GRUPOS_HOJE: { id: GrupoHoje; rotulo: string; cor: string; vazio: string }[] = [
  { id: "EM_SEPARACAO", rotulo: "Em separação", cor: "#f59e0b", vazio: "Nenhuma carga em separação agora." },
  { id: "CARREGADO", rotulo: "Carregadas", cor: "#3b82f6", vazio: "Nenhuma carga carregada no caminhão agora." },
  { id: "EM_ROTA", rotulo: "Em rota", cor: "#8b5cf6", vazio: "Nenhuma carga em rota agora." },
  { id: "ENTREGUE", rotulo: "Entregues hoje", cor: "#10b981", vazio: "Nenhuma carga entregue hoje ainda." },
  { id: "FINALIZADA", rotulo: "Finalizadas hoje", cor: "#059669", vazio: "Nenhuma carga finalizada com canhoto hoje ainda." },
];

export const EM_ANDAMENTO = ["EM_SEPARACAO", "CARREGADO", "EM_ROTA"] as const;
export const CONCLUIDA = ["ENTREGUE", "FINALIZADO"] as const;

export function grupoDoDia(e: {
  status: string;
  dataDevolucaoFabrica?: string | Date | null;
  concluidaHoje: boolean;
  temCanhoto: boolean;
}): GrupoHoje | null {
  if ((EM_ANDAMENTO as readonly string[]).includes(e.status)) return e.status as GrupoHoje;
  if (!(CONCLUIDA as readonly string[]).includes(e.status) || !e.concluidaHoje) return null;
  if (e.dataDevolucaoFabrica) return null; // voltou para a fabrica, nao foi entregue
  return e.temCanhoto ? "FINALIZADA" : "ENTREGUE";
}

/** Meia-noite de hoje em Brasilia (sem horario de verao desde 2019). */
export function inicioDoDia(agora: Date = new Date()): Date {
  const dia = agora.toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  return new Date(`${dia}T00:00:00-03:00`);
}
