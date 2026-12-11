// Feature flags do sistema.
// Mantenha esses toggles centralizados: quando quiser reativar um módulo
// que foi desligado, basta trocar para true e todo o UI/gating volta.

/**
 * Módulo de Qualidade Operacional (avaliação por entrega/rota).
 * Desligado a pedido em jul/2026 — código do módulo mantido intacto
 * (páginas, API, componentes) para permitir reativação futura sem retrabalho.
 */
export const QUALIDADE_ENABLED = false;

/**
 * Pop-up "Avisar embarcador da entrega" que abria sozinho ao concluir a entrega.
 * Desligado a pedido em dez/2026. O aviso manual (menu Acoes da entrega) continua.
 */
export const AVISO_ENTREGA_AUTOMATICO = false;
