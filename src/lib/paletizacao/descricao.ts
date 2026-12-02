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

// Mais longos primeiro, senao "XXG44" seria lido como "G44". Aceita tamanho
// duplo (P/M, G/XG, G/EG) e, depois do numero de unidades, a quantidade de
// pacotes por caixa grudada ou nao ("M34X4", "G30 X 4PC", "XG 20X04") e um
// sufixo curto de letras ("4P", "2PEFC", "UN").
const LETRA = "XXXG|XXG|XG|EG|RN|PP|P|M|G";
const TAMANHO = new RegExp(`(?:^| )((?:${LETRA})(?:/(?:${LETRA}))?) ?(\\d{1,3})(?: ?X ?(\\d{1,2}))?[A-Z]{0,4}(?= |$)`);

/** Tamanho da fralda (letra + unidades) e, se vier, pacotes por caixa. */
export function lerTamanho(texto: string | null | undefined): { tamanho: string; pacotes: number | null } | null {
  const m = normalizarDescricao(texto).match(TAMANHO);
  if (!m) return null;
  return { tamanho: `${m[1]}${Number(m[2])}`, pacotes: m[3] ? Number(m[3]) : null };
}

export function extrairTamanho(texto: string | null | undefined): string | null {
  return lerTamanho(texto)?.tamanho ?? null;
}
