import { test } from "node:test";
import assert from "node:assert/strict";
import { referenciaDaEntrega, textoDevolvidoFabrica } from "../../src/lib/declaracao-saida";

test("resolucao igual a do Resolver → Devolvido à Fábrica, no dia de Sao Paulo", () => {
  const em = new Date("2026-12-10T01:30:00Z"); // ainda 09/12 em Sao Paulo
  assert.equal(
    textoDevolvidoFabrica(em, { transportadora: "PORTO LOG", motorista: "WALTER", placa: "GFF4696" }),
    "Devolvido à Fábrica em 09/12/2026 — Transp: PORTO LOG · Mot: WALTER · Placa: GFF4696",
  );
});

test("lista todas as NFs da entrega, mesmo quando o codigo cita so uma", () => {
  const e = { codigo: "1674301", notas: [{ numero: "1674302" }, { numero: "1674301" }] };
  assert.equal(referenciaDaEntrega(e), "NF 1674301, NF 1674302");
});

test("sem NF cai no codigo; sem entrega vira traco", () => {
  assert.equal(referenciaDaEntrega({ codigo: "ENT-00088", notas: [] }), "ENT-00088");
  assert.equal(referenciaDaEntrega(null), "—");
});
