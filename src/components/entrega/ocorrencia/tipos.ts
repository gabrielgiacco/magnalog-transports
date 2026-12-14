// Tipos de ocorrencia e destinos da NF que volta numa recusa parcial.
// O tipo e String no banco: o valor vai como esta aqui, o rotulo so existe na tela.

export const TIPOS_OCORRENCIA = [
  "ATRASO",
  "AVARIA",
  "RECUSA",
  "RECUSA_PARCIAL",
  "ENDERECO_NAO_ENCONTRADO",
  "CLIENTE_AUSENTE",
  "OUTROS",
] as const;

const ROTULOS_TIPO: Partial<Record<string, string>> = {
  RECUSA_PARCIAL: "RECUSA PARCIAL / DIVERGÊNCIA FISCAL",
};

export const rotuloTipo = (tipo: string) => ROTULOS_TIPO[tipo] ?? tipo.replace(/_/g, " ");

export const DESTINOS_RETORNO = [
  { valor: "NOVA_ENTREGA", titulo: "Nova entrega", descricao: "Volta para Programado e fica disponível para agendar." },
  { valor: "DEPOSITO", titulo: "Guardar no depósito", descricao: "Fica parada aguardando decisão (reentregar, devolver ou descartar depois)." },
  { valor: "FABRICA", titulo: "Retorno à fábrica", descricao: "Aguarda a retirada; aparece na Declaração de Saída." },
  { valor: "DESCARTE", titulo: "Descarte", descricao: "Baixada como perda." },
] as const;

export type DestinoRetorno = (typeof DESTINOS_RETORNO)[number]["valor"];

// Data de hoje no fuso do navegador (toISOString usa UTC e, apos 21h em Brasilia, sugere amanha)
export const hojeLocal = () => new Date().toLocaleDateString("sv-SE");
