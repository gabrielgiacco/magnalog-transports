import { test } from "node:test";
import assert from "node:assert/strict";
import { resumirPaletizacao, textoPaletes } from "../../src/lib/paletizacao-resumo";

const norma56 = { lastro: 7, altura: 8, quantidadeCaixasPalete: 56 };

test("caso da ficha: 1320 cx na norma 7x8=56 dao 24 paletes (23 int. + ponta 32 cx)", () => {
  const [i] = resumirPaletizacao([{ numero: "1682051", produtos: [
    { codigo: "209796", descricao: "FRALDA BABYSEC PRM SHRT HIP G 2X48", quantidade: 1320, norma: norma56 },
  ] }]);
  assert.equal(i.norma, "7 x 8 = 56");
  assert.equal(i.paletes, 24);
  assert.equal(textoPaletes(i), "24 (23 int. + ponta 32 cx)");
});

test("so inteiros, so ponta e sem norma", () => {
  const [a, b, c] = resumirPaletizacao([{ numero: "1", produtos: [
    { codigo: "a", descricao: "A", quantidade: 112, norma: norma56 },
    { codigo: "b", descricao: "B", quantidade: 10, norma: norma56 },
    { codigo: "c", descricao: "C", quantidade: 40, norma: null },
  ] }]);
  assert.equal(textoPaletes(a), "2 (int.)");
  assert.equal(textoPaletes(b), "1 (ponta 10 cx)");
  assert.equal(textoPaletes(c), "sem norma");
  assert.equal(c.paletes, 0);
});

test("mantem a NF de cada produto", () => {
  const itens = resumirPaletizacao([
    { numero: "10", produtos: [{ codigo: "x", descricao: "X", quantidade: 56, norma: norma56 }] },
    { numero: "11", produtos: [{ codigo: "x", descricao: "X", quantidade: 56, norma: norma56 }] },
  ]);
  assert.deepEqual(itens.map((i) => i.nf), ["10", "11"]);
});

test("mesmo codigo repetido na NF vira uma linha so, com as caixas somadas", () => {
  const norma36 = { lastro: 6, altura: 6, quantidadeCaixasPalete: 36 };
  const itens = resumirPaletizacao([{ numero: "115375", produtos: [
    { codigo: "m18", descricao: "ENGATINHA M18X6", quantidade: 3, norma: norma36 },
    { codigo: "g16", descricao: "G16X6", quantidade: 5, norma: null },
    { codigo: "m18", descricao: "ENGATINHA M18X6", quantidade: 25, norma: norma36 },
    { codigo: "m18", descricao: "ENGATINHA M18X6", quantidade: 2, norma: norma36 },
    { codigo: "g16", descricao: "G16X6", quantidade: 25, norma: null },
  ] }]);
  assert.deepEqual(itens.map((i) => [i.codigo, i.caixas, i.paletes]), [["m18", 30, 1], ["g16", 30, 0]]);
  assert.equal(textoPaletes(itens[0]), "1 (ponta 30 cx)");
});

test("linhas sem codigo continuam separadas", () => {
  const itens = resumirPaletizacao([{ numero: "1", produtos: [
    { codigo: "", descricao: "A", quantidade: 10, norma: norma56 },
    { codigo: "", descricao: "B", quantidade: 10, norma: norma56 },
  ] }]);
  assert.equal(itens.length, 2);
});
