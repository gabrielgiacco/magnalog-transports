import { test } from "node:test";
import assert from "node:assert/strict";
import { hojeSaoPaulo, isPago, planoLancamentoAcerto } from "../../src/lib/financeiro/acerto-motorista";

// 2026-12-23 02:30 UTC = 2026-12-22 23:30 em Sao Paulo (UTC-3)
const antesDoDia = new Date("2026-12-23T02:30:00Z");
// 2026-12-23 03:30 UTC = 2026-12-23 00:30 em Sao Paulo
const depoisDaMeiaNoite = new Date("2026-12-23T03:30:00Z");

test("hoje e o dia civil de Sao Paulo, nao o dia UTC", () => {
  assert.equal(hojeSaoPaulo(antesDoDia), "2026-12-22");
  assert.equal(hojeSaoPaulo(depoisDaMeiaNoite), "2026-12-23");
});

test("isPago: data de hoje ou anterior e paga; futura nao; nula nao", () => {
  assert.equal(isPago("2026-12-22", antesDoDia), true);
  assert.equal(isPago("2026-12-23", antesDoDia), false);
  assert.equal(isPago("2026-12-23", depoisDaMeiaNoite), true);
  assert.equal(isPago("2026-12-24", depoisDaMeiaNoite), false);
  assert.equal(isPago(null, depoisDaMeiaNoite), false);
  assert.equal(isPago(undefined, depoisDaMeiaNoite), false);
});

test("isPago aceita Date gravado a meia-noite UTC do dia escolhido", () => {
  assert.equal(isPago(new Date("2026-12-23T00:00:00Z"), depoisDaMeiaNoite), true);
  assert.equal(isPago(new Date("2026-12-23T00:00:00Z"), antesDoDia), false);
});

test("plano: valor zero ou negativo remove o lancamento", () => {
  assert.deepEqual(planoLancamentoAcerto(0, new Date("2026-01-01T00:00:00Z"), antesDoDia), { acao: "REMOVER" });
  assert.deepEqual(planoLancamentoAcerto(-5, null, antesDoDia), { acao: "REMOVER" });
});

test("plano: sem data fica PENDENTE sem data de pagamento", () => {
  assert.deepEqual(planoLancamentoAcerto(100, null, antesDoDia), {
    acao: "GRAVAR", status: "PENDENTE", dataPagamento: null, dataVencimento: null,
  });
});

test("plano: data futura agenda (PENDENTE com vencimento na data)", () => {
  const futura = new Date("2026-12-30T00:00:00Z");
  assert.deepEqual(planoLancamentoAcerto(100, futura, antesDoDia), {
    acao: "GRAVAR", status: "PENDENTE", dataPagamento: null, dataVencimento: futura,
  });
});

test("plano: data de hoje ou passada e PAGO", () => {
  const hoje = new Date("2026-12-23T00:00:00Z");
  assert.deepEqual(planoLancamentoAcerto(100, hoje, depoisDaMeiaNoite), {
    acao: "GRAVAR", status: "PAGO", dataPagamento: hoje, dataVencimento: null,
  });
});
