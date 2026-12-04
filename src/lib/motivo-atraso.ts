// Motivo de a entrega nao ter saido no dia agendado. Perguntado no pop-up que
// abre quando a entrega e marcada como entregue depois do agendamento.
// Gravado em Entrega.motivoAtraso (codigo) e Entrega.motivoAtrasoTexto (so em OUTROS).

export const MOTIVOS_ATRASO = [
  { codigo: "CLIENTE_REAGENDOU", rotulo: "Cliente pediu outra data" },
  { codigo: "CLIENTE_RECUSOU", rotulo: "Cliente recusou" },
  { codigo: "CLIENTE_FECHADO", rotulo: "Cliente fechado / ausente" },
  { codigo: "ENDERECO_NAO_ENCONTRADO", rotulo: "Endereço não encontrado" },
  { codigo: "EXCESSO_EXPEDICAO", rotulo: "Excesso de expedição" },
  { codigo: "FALTA_VEICULO", rotulo: "Falta de veículo / motorista" },
  { codigo: "PROBLEMA_VEICULO", rotulo: "Problema no veículo" },
  { codigo: "AVARIA", rotulo: "Avaria na carga" },
  { codigo: "OUTROS", rotulo: "Outros" },
] as const;

export type CodigoMotivoAtraso = (typeof MOTIVOS_ATRASO)[number]["codigo"];

/** Entregas atrasadas sem motivo (as antigas e as que fecharam o pop-up sem escolher). */
export const SEM_MOTIVO = "NAO_INFORMADO";

export const motivoValido = (v: unknown): v is CodigoMotivoAtraso =>
  MOTIVOS_ATRASO.some((m) => m.codigo === v);

/** Texto para mostrar: o rotulo, ou o que foi digitado em "Outros". */
export function rotuloMotivoAtraso(codigo: string | null | undefined, texto?: string | null): string {
  if (!codigo || codigo === SEM_MOTIVO) return "Não informado";
  if (codigo === "OUTROS" && texto?.trim()) return texto.trim();
  return MOTIVOS_ATRASO.find((m) => m.codigo === codigo)?.rotulo ?? codigo;
}
