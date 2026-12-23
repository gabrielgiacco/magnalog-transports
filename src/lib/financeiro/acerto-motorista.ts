// Regras puras do acerto de motoristas terceiros. Uma data de pagamento chega como
// "AAAA-MM-DD" (dia escolhido no formulario) ou como Date gravado a meia-noite UTC
// desse mesmo dia; por isso o dia e lido da parte de data, sem conversao de fuso.
// "Hoje" e o dia civil de Sao Paulo.

export function hojeSaoPaulo(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(agora);
}

function diaDoValor(valor: string | Date | null | undefined): string | null {
  if (!valor) return null;
  if (typeof valor === "string") return valor.slice(0, 10);
  return valor.toISOString().slice(0, 10);
}

// Pago = a data ja chegou (hoje ou antes). Data futura e apenas previsao.
export function isPago(valor: string | Date | null | undefined, agora: Date = new Date()): boolean {
  const dia = diaDoValor(valor);
  return dia !== null && dia <= hojeSaoPaulo(agora);
}

export type PlanoLancamentoAcerto =
  | { acao: "REMOVER" }
  | { acao: "GRAVAR"; status: "PAGO" | "PENDENTE"; dataPagamento: Date | null; dataVencimento: Date | null };

// Como refletir um componente do acerto (saldo, adiantamento, saida, descarga) no
// financeiro: valor zerado remove o lancamento; data futura vira previsao PENDENTE
// com vencimento na data; data de hoje ou passada vira PAGO.
export function planoLancamentoAcerto(
  valor: number,
  dataPagamento: Date | null,
  agora: Date = new Date(),
): PlanoLancamentoAcerto {
  if (!(valor > 0)) return { acao: "REMOVER" };
  if (isPago(dataPagamento, agora)) {
    return { acao: "GRAVAR", status: "PAGO", dataPagamento, dataVencimento: null };
  }
  return { acao: "GRAVAR", status: "PENDENTE", dataPagamento: null, dataVencimento: dataPagamento };
}
