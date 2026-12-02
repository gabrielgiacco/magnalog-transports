import { test } from "node:test";
import assert from "node:assert/strict";
import { assinaturaCabecalho, inteiroPositivo, lerLinhas, prepararNormas, validarNorma } from "../../src/lib/paletizacao/planilha";

test("total = lastro x camadas: ok", () => {
  assert.deepEqual(validarNorma(10, 5, 50), { lastro: 10, camadas: 5, total: 50, situacao: "OK" });
});

test("colunas trocadas: a multiplicacao acha o total e corrige", () => {
  // lastro 12, mas camadas veio na coluna do total e o total na de camadas
  assert.deepEqual(validarNorma(12, 60, 5), { lastro: 12, camadas: 5, total: 60, situacao: "CORRIGIDA" });
  assert.deepEqual(validarNorma(60, 12, 5), { lastro: 12, camadas: 5, total: 60, situacao: "CORRIGIDA" });
});

test("nada fecha: invalida", () => {
  assert.equal(validarNorma(10, 5, 40).situacao, "INVALIDA");
});

test("sem total calcula; so total marca SO_TOTAL", () => {
  assert.deepEqual(validarNorma(10, 5, null), { lastro: 10, camadas: 5, total: 50, situacao: "OK" });
  assert.deepEqual(validarNorma(null, null, 60), { lastro: null, camadas: null, total: 60, situacao: "SO_TOTAL" });
});

test("inteiroPositivo aceita texto com virgula e recusa lixo", () => {
  assert.equal(inteiroPositivo("12,0"), 12);
  assert.equal(inteiroPositivo(8), 8);
  assert.equal(inteiroPositivo("abc"), null);
  assert.equal(inteiroPositivo(0), null);
  assert.equal(inteiroPositivo(2.5), null);
});

test("lerLinhas usa o mapa e pula linha vazia", () => {
  const matriz = [
    ["Titulo"],
    ["CODFAB", "Descricao", "Lastro", "Camada", "Total"],
    ["A1", "FRALDA M34", 10, 5, 50],
    [],
    ["", "FRALDA G28", "8", "6", ""],
  ];
  const linhas = lerLinhas(matriz, { codigo: 0, descricao: 1, lastro: 2, camadas: 3, total: 4 }, 1, "norma.xlsx · Aba1");
  assert.equal(linhas.length, 2);
  assert.deepEqual(linhas[0], {
    origem: "norma.xlsx · Aba1 · linha 3", codigo: "A1", descricao: "FRALDA M34", lastro: 10, camadas: 5, total: 50,
    caixaAlturaCm: null, caixaLarguraCm: null, caixaComprimentoCm: null,
  });
  assert.equal(linhas[1].codigo, null);
  assert.equal(linhas[1].lastro, 8);
});

test("assinatura do cabecalho ignora acento, caixa e celulas vazias no fim", () => {
  assert.equal(assinaturaCabecalho(["Código", " Descrição ", "Lastro", null, ""]), "CODIGO|DESCRICAO|LASTRO");
});

test("linha so com total e completada por outra aba com o mesmo tamanho", () => {
  const vazio = { codigo: null, caixaAlturaCm: null, caixaLarguraCm: null, caixaComprimentoCm: null };
  const normas = prepararNormas([
    { ...vazio, origem: "a", descricao: "FRALDA JUMBO XG24", lastro: null, camadas: null, total: 60 },
    { ...vazio, origem: "b", descricao: "FRALDA DN XG 24", lastro: 12, camadas: 5, total: 60 },
    { ...vazio, origem: "c", descricao: "FRALDA G28", lastro: null, camadas: null, total: 40 },
  ]);
  assert.equal(normas[0].situacao, "COMPLETADA");
  assert.equal(normas[0].lastro, 12);
  assert.equal(normas[0].camadas, 5);
  assert.equal(normas[0].tamanho, "XG24");
  assert.equal(normas[2].situacao, "SO_TOTAL");
});
