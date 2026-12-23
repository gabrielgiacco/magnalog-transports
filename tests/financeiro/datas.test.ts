import { test } from "node:test";
import assert from "node:assert/strict";
import { dataCivilSP, inicioDiaSP, inicioAmanhaSP, mesCivilSP } from "../../src/lib/financeiro/datas";

test("dia civil e de Sao Paulo, nao UTC: 02:30Z de 23/12 ainda e 22/12 em SP", () => {
  assert.deepEqual(dataCivilSP(new Date("2026-12-23T02:30:00Z")), { ano: 2026, mes: 12, dia: 22 });
  assert.deepEqual(dataCivilSP(new Date("2026-12-23T03:00:00Z")), { ano: 2026, mes: 12, dia: 23 });
});

test("inicioDiaSP devolve a meia-noite UTC do dia civil de SP (mesma codificacao das datas gravadas)", () => {
  assert.equal(inicioDiaSP(new Date("2026-12-23T02:30:00Z")).toISOString(), "2026-12-22T00:00:00.000Z");
  assert.equal(inicioDiaSP(new Date("2026-12-23T18:00:00Z")).toISOString(), "2026-12-23T00:00:00.000Z");
});

test("virada de ano: 02:30Z de 01/01 ainda e 31/12 em SP", () => {
  const agora = new Date("2027-01-01T02:30:00Z");
  assert.deepEqual(mesCivilSP(agora), { ano: 2026, mes: 12 });
  assert.equal(inicioDiaSP(agora).toISOString(), "2026-12-31T00:00:00.000Z");
  assert.equal(inicioAmanhaSP(agora).toISOString(), "2027-01-01T00:00:00.000Z");
});

test("vencimento de hoje nao e vencido: gravado a meia-noite UTC do dia, nao e menor que inicioDiaSP", () => {
  const agora = new Date("2026-12-23T15:00:00Z");
  const vencimentoHoje = new Date(Date.UTC(2026, 11, 23));
  assert.equal(vencimentoHoje < inicioDiaSP(agora), false);
  const vencimentoOntem = new Date(Date.UTC(2026, 11, 22));
  assert.equal(vencimentoOntem < inicioDiaSP(agora), true);
});

test("pagamento de amanha (data futura) nao entra no saldo de hoje", () => {
  const agora = new Date("2026-12-23T22:00:00Z"); // 19:00 em SP
  const pagamentoAmanha = new Date(Date.UTC(2026, 11, 24));
  assert.equal(pagamentoAmanha < inicioAmanhaSP(agora), false);
  const pagamentoHoje = new Date(Date.UTC(2026, 11, 23));
  assert.equal(pagamentoHoje < inicioAmanhaSP(agora), true);
});
