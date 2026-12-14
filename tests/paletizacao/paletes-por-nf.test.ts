import { test } from "node:test";
import assert from "node:assert/strict";
import { paletesPorNF } from "../../src/lib/paletes-por-nf";

const norma = (n: number) => ({ quantidadeCaixasPalete: n });

test("NF 115367: mesmo produto em varias linhas soma antes de paletizar (21, nao 26)", () => {
  const [nf] = paletesPorNF([{
    id: "1", numero: "115367",
    produtos: [
      { codigo: "8010071", quantidade: 100, norma: norma(30) },
      { codigo: "8010071", quantidade: 200, norma: norma(30) },
      { codigo: "8010007", quantidade: 10, norma: norma(45) },
      { codigo: "8010007", quantidade: 20, norma: norma(45) },
      { codigo: "8010007", quantidade: 10, norma: norma(45) },
      { codigo: "8010006", quantidade: 200, norma: norma(35) },
      { codigo: "8010010", quantidade: 1, norma: norma(40) },
      { codigo: "8010010", quantidade: 1, norma: norma(40) },
      { codigo: "8010010", quantidade: 158, norma: norma(40) },
    ],
  }]);
  assert.equal(nf.inteiros, 19);
  assert.equal(nf.pontas, 2);
  assert.equal(nf.paletes, 21);
  assert.equal(nf.caixas, 700);
  assert.equal(nf.itensSemNorma, 0);
});

test("produto sem norma conta uma vez, mesmo repetido em varias linhas", () => {
  const [nf] = paletesPorNF([{
    id: "1", numero: "1",
    produtos: [
      { codigo: "A", quantidade: 5, norma: null },
      { codigo: "A", quantidade: 5, norma: null },
      { codigo: "B", quantidade: 10, norma: norma(10) },
    ],
  }]);
  assert.equal(nf.itensSemNorma, 1);
  assert.equal(nf.paletes, 1);
  assert.equal(nf.caixas, 20);
});

test("linhas sem codigo continuam separadas", () => {
  const [nf] = paletesPorNF([{
    id: "1", numero: "1",
    produtos: [{ quantidade: 5, norma: norma(10) }, { quantidade: 5, norma: norma(10) }],
  }]);
  assert.equal(nf.pontas, 2);
});
