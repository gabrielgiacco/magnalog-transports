import { test } from "node:test";
import assert from "node:assert/strict";
import { validarCtesFatura } from "../../src/lib/financeiro/fatura-cte";

const ok = { id: "c1", numero: "100", faturaId: null, tomadorCnpj: "11.111.111/0001-11" };

test("CT-es livres do mesmo tomador passam", () => {
  assert.equal(validarCtesFatura("11111111000111", ["c1"], [ok]), null);
});

test("CT-e ja em outra fatura e recusado com o numero", () => {
  const msg = validarCtesFatura("11111111000111", ["c1"], [{ ...ok, faturaId: "f9" }]);
  assert.match(msg ?? "", /100/);
});

test("tomador diferente do cliente da fatura e recusado", () => {
  const msg = validarCtesFatura("22222222000122", ["c1"], [ok]);
  assert.match(msg ?? "", /tomador/i);
});

test("CT-e inexistente e recusado", () => {
  assert.notEqual(validarCtesFatura("11111111000111", ["c1", "c2"], [ok]), null);
});
