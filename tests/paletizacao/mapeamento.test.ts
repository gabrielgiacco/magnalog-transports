import { test } from "node:test";
import assert from "node:assert/strict";
import { acharLinhaCabecalho, mapaCompleto, sugerirMapa } from "../../src/lib/paletizacao/mapeamento";

test("layout completo com medidas da caixa", () => {
  const m = sugerirMapa(["CODFAB", "DESCRIÇÃO", "CX/CAMADA", "CAMADAS", "CX/PALETE", "ALTURA CX (CM)", "LARGURA", "COMPRIMENTO"]);
  assert.deepEqual(m, { codigo: 0, descricao: 1, lastro: 2, camadas: 3, total: 4, caixaAltura: 5, caixaLargura: 6, caixaComprimento: 7 });
});

test("layout simples: altura sem cm e camadas", () => {
  assert.deepEqual(sugerirMapa(["Código", "Produto", "Lastro", "Altura", "Total"]),
    { codigo: 0, descricao: 1, lastro: 2, camadas: 3, total: 4 });
});

test("EAN nao vira codigo e so total ja basta", () => {
  const m = sugerirMapa(["EAN", "COD PRODUTO", "DESCRICAO", "QTD CX PALETE"]);
  assert.deepEqual(m, { codigo: 1, descricao: 2, total: 3 });
  assert.equal(mapaCompleto(m), true);
});

test("sem descricao o mapa nao esta completo", () => {
  assert.equal(mapaCompleto(sugerirMapa(["LASTRO", "CAMADAS"])), false);
});

test("acha o cabecalho depois das linhas de titulo", () => {
  const matriz = [
    ["NORMA DE PALETIZACAO 2026"],
    [],
    ["Código", "Descrição", "Lastro", "Camadas", "Total"],
    ["1", "FRALDA M34", 10, 6, 60],
  ];
  assert.equal(acharLinhaCabecalho(matriz), 2);
  assert.equal(acharLinhaCabecalho([["a", "b"], [1, 2]]), -1);
});
