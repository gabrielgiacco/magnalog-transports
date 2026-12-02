import { test } from "node:test";
import assert from "node:assert/strict";
import { casarProdutos } from "../../src/lib/paletizacao/casar";
import { prepararNormas, LinhaPlanilha } from "../../src/lib/paletizacao/planilha";

const linha = (codigo: string | null, descricao: string, lastro: number, camadas: number, total: number): LinhaPlanilha =>
  ({ origem: "x", codigo, descricao, lastro, camadas, total, caixaAlturaCm: null, caixaLarguraCm: null, caixaComprimentoCm: null });

test("match por codigo (Softys): confianca ALTA, zeros a esquerda nao importam", () => {
  const normas = prepararNormas([linha("12345", "PAPEL HIG ELITE 30M", 8, 6, 48)]);
  const [c] = casarProdutos([{ codigo: "0012345", descricao: "PAPEL HIGIENICO ELITE" }], normas);
  assert.equal(c.fonte, "CODIGO");
  assert.equal(c.confianca, "ALTA");
  assert.deepEqual(c.norma, { lastro: 8, camadas: 6, total: 48 });
});

test("match por tamanho ignorando linha comercial (Unicharm)", () => {
  const normas = prepararNormas([linha("CF-9", "MAMYPOKO JUMBO M 34", 10, 6, 60), linha("CF-10", "MAMYPOKO JUMBO G 28", 10, 5, 50)]);
  const r = casarProdutos([
    { codigo: "789001", descricao: "FRALDA MAMYPOKO DN M34" },
    { codigo: "789002", descricao: "FRALDA MAMYPOKO SUPER PROTEÇÃO M 34 UN" },
  ], normas);
  for (const c of r) {
    assert.equal(c.fonte, "DESCRICAO");
    assert.equal(c.confianca, "MEDIA");
    assert.deepEqual(c.norma, { lastro: 10, camadas: 6, total: 60 });
  }
});

test("varios candidatos com a mesma norma continuam MEDIA", () => {
  const normas = prepararNormas([linha("A", "DN XG24", 12, 5, 60), linha("B", "HP XG 24", 12, 5, 60)]);
  const [c] = casarProdutos([{ codigo: "1", descricao: "FRALDA SP XG24" }], normas);
  assert.equal(c.confianca, "MEDIA");
  assert.equal(c.candidatos.length, 2);
});

test("pacotes por caixa desempatam o mesmo tamanho", () => {
  const normas = prepararNormas([linha("A", "MPOKO CR GG M68X2 PEFC", 8, 5, 40), linha("B", "MPOKO CR JB M68X4", 6, 5, 30)]);
  const [c] = casarProdutos([{ codigo: "1", descricao: "MPOKO FRALDA CALCA DN GG M68X2PEFC" }], normas);
  assert.equal(c.confianca, "MEDIA");
  assert.deepEqual(c.norma, { lastro: 8, camadas: 5, total: 40 });
});

test("candidatos com normas diferentes: BAIXA, sem norma", () => {
  const normas = prepararNormas([linha("A", "DN XG24", 12, 5, 60), linha("B", "HP XG 24", 10, 5, 50)]);
  const [c] = casarProdutos([{ codigo: "1", descricao: "FRALDA SP XG24" }], normas);
  assert.equal(c.confianca, "BAIXA");
  assert.equal(c.norma, null);
  assert.equal(c.candidatos.length, 2);
});

test("sem codigo igual e sem tamanho: BAIXA", () => {
  const normas = prepararNormas([linha("A", "DN XG24", 12, 5, 60)]);
  const [c] = casarProdutos([{ codigo: "1", descricao: "LENCO UMEDECIDO 48UN" }], normas);
  assert.equal(c.confianca, "BAIXA");
  assert.equal(c.fonte, null);
});

test("codigo igual mas linha invalida: BAIXA com motivo", () => {
  const normas = prepararNormas([linha("A", "DN XG24", 12, 5, 61)]);
  const [c] = casarProdutos([{ codigo: "A", descricao: "FRALDA XG24" }], normas);
  assert.equal(c.fonte, "CODIGO");
  assert.equal(c.confianca, "BAIXA");
  assert.equal(c.norma, null);
});
