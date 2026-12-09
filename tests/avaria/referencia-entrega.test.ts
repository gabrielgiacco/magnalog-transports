import { test } from "node:test";
import assert from "node:assert/strict";
import { referenciaDaEntrega } from "../../src/lib/declaracao-saida";

test("lista todas as NFs da entrega, mesmo quando o codigo cita so uma", () => {
  const e = { codigo: "1674301", notas: [{ numero: "1674302" }, { numero: "1674301" }] };
  assert.equal(referenciaDaEntrega(e), "NF 1674301, NF 1674302");
});

test("sem NF cai no codigo; sem entrega vira traco", () => {
  assert.equal(referenciaDaEntrega({ codigo: "ENT-00088", notas: [] }), "ENT-00088");
  assert.equal(referenciaDaEntrega(null), "—");
});
