import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizarDescricao, extrairTamanho } from "../../src/lib/paletizacao/descricao";

test("normaliza acento, &amp;, ruido e pontuacao", () => {
  assert.equal(normalizarDescricao("Fralda Mônica  PEFC dia&amp;noite, M34 imp."), "FRALDA MONICA DIA&NOITE M34");
});

test("extrai o token de tamanho", () => {
  assert.equal(extrairTamanho("FRALDA BABYSEC DN XG 24"), "XG24");
  assert.equal(extrairTamanho("FRALDA SP XXG44"), "XXG44");
  assert.equal(extrairTamanho("FRALDA PREMIUM G/EG 32UN"), "G/EG32");
  assert.equal(extrairTamanho("FRALDA JUMBO M68"), "M68");
  assert.equal(extrairTamanho("FRALDA RN 20 UN"), "RN20");
  assert.equal(extrairTamanho("PAPEL TOALHA 2X1000"), null);
  assert.equal(extrairTamanho("CAIXA P 8X1"), null);
});

test("linha comercial nao muda o tamanho", () => {
  assert.equal(extrairTamanho("FRALDA MAMYPOKO DN M34"), extrairTamanho("FRALDA MAMYPOKO SUPER PROTEÇÃO M 34 UN"));
});
