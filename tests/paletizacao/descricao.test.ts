import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizarDescricao, extrairTamanho, lerTamanho } from "../../src/lib/paletizacao/descricao";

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
  assert.equal(extrairTamanho("LIFREE ABSORVENTE FRALDA-CALCA 20X6PC"), null);
  assert.equal(extrairTamanho("ABS FEM INTIM T PROT SECA DI 30X16 G"), null);
});

test("formatos reais: pacotes grudados no tamanho (Unicharm, Drylock)", () => {
  assert.equal(extrairTamanho("MPOKO FRALDA CALCA DN GG XXG44X2 PEFC"), "XXG44");
  assert.equal(extrairTamanho("MPOKO FRALDA CALCA DN JB HAI M34X4P"), "M34");
  assert.equal(extrairTamanho("MPOKO FRALDA CALCA DN GG M68X2PEFC"), "M68");
  assert.equal(extrairTamanho("FRALDA CALCA DIA&amp;NOITE - G30 X 4PC"), "G30");
  assert.equal(extrairTamanho("LIFREE FRALDA CALCA SC JB P/M16X4"), "P/M16");
  assert.equal(extrairTamanho("LIFREE FRALDA CALCA EA JB G/XG16X4"), "G/XG16");
  assert.equal(extrairTamanho("FRALDA DAUF BASIC PLUS JUMBO XG 20X04"), "XG20");
  assert.equal(extrairTamanho("FRALDA AD MATURI CONFORT M 08X08 A0"), "M8");
  assert.equal(extrairTamanho("FRALDA AP DAUF PROTECT G/EG 32X04 A3"), "G/EG32");
});

test("quantidade de pacotes por caixa sai separada", () => {
  assert.deepEqual(lerTamanho("MPOKO FRALDA CALCA CR JB M34X4 PEFC"), { tamanho: "M34", pacotes: 4 });
  assert.deepEqual(lerTamanho("FRALDA BULNEZ BABY JUMBO M 34X08"), { tamanho: "M34", pacotes: 8 });
  assert.deepEqual(lerTamanho("FRALDA MAMYPOKO DN M34"), { tamanho: "M34", pacotes: null });
  assert.equal(lerTamanho("PAPEL TOALHA 2X1000"), null);
});

test("linha comercial nao muda o tamanho", () => {
  assert.equal(extrairTamanho("FRALDA MAMYPOKO DN M34"), extrairTamanho("FRALDA MAMYPOKO SUPER PROTEÇÃO M 34 UN"));
});
