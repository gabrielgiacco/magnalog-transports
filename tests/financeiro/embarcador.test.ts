import { test } from "node:test";
import assert from "node:assert/strict";
import { escolherEmbarcador } from "../../src/lib/financeiro/embarcador";

test("sem NF nao ha embarcador", () => {
  assert.equal(escolherEmbarcador([]), null);
});

test("emitente com mais NFs vence", () => {
  const e = escolherEmbarcador([
    { emitenteCnpj: "11111111000111", emitenteRazao: "A", valorNota: 10 },
    { emitenteCnpj: "22222222000122", emitenteRazao: "B", valorNota: 1 },
    { emitenteCnpj: "22222222000122", emitenteRazao: "B", valorNota: 1 },
  ]);
  assert.deepEqual(e, { cnpj: "22222222000122", nome: "B" });
});

test("empate em NFs decide pelo valor das notas", () => {
  const e = escolherEmbarcador([
    { emitenteCnpj: "11111111000111", emitenteRazao: "A", valorNota: 10 },
    { emitenteCnpj: "22222222000122", emitenteRazao: "B", valorNota: 50 },
  ]);
  assert.equal(e?.cnpj, "22222222000122");
});

test("empate total fica com o primeiro na ordem das notas", () => {
  const e = escolherEmbarcador([
    { emitenteCnpj: "11111111000111", emitenteRazao: "A", valorNota: 10 },
    { emitenteCnpj: "22222222000122", emitenteRazao: "B", valorNota: 10 },
  ]);
  assert.equal(e?.cnpj, "11111111000111");
});

test("normaliza CNPJ formatado e ignora emitente vazio", () => {
  const e = escolherEmbarcador([
    { emitenteCnpj: "", emitenteRazao: "X", valorNota: 999 },
    { emitenteCnpj: "11.111.111/0001-11", emitenteRazao: "A", valorNota: 1 },
  ]);
  assert.deepEqual(e, { cnpj: "11111111000111", nome: "A" });
});
