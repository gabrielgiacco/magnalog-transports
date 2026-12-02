// Normaliza descricao de produto e extrai o tamanho da fralda. O tamanho
// (M34, XG24, G/EG32...) e o que define a paletizacao: a linha comercial
// (DN, SP, Jumbo, Dia&Noite...) e so nome e nao muda a norma.

const RUIDO = new Set(["PEFC", "IMP", "PC"]);

export function normalizarDescricao(texto: string | null | undefined): string {
  return String(texto ?? "")
    .replace(/&amp;/gi, "&")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9&/]+/g, " ")
    .split(" ")
    .filter((p) => p && !RUIDO.has(p))
    .join(" ");
}

// Mais longos primeiro, senao "XXG44" seria lido como "G44". O numero precisa
// terminar a palavra (ou vir seguido de UN), para "P 8X1" nao virar tamanho.
const TAMANHO = /(?:^| )(G\/EG|XXXG|XXG|XG|EG|RN|PP|P|M|G) ?(\d{1,3})(?:UN|U)?(?= |$)/;

export function extrairTamanho(texto: string | null | undefined): string | null {
  const m = normalizarDescricao(texto).match(TAMANHO);
  return m ? `${m[1]}${m[2]}` : null;
}
