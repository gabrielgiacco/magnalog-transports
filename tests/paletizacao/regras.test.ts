import { test } from "node:test";
import assert from "node:assert/strict";
import { camadasPorAltura, escolherRegra, resolverNorma, raizCnpj } from "../../src/lib/paletizacao/regras";

const base = { lastro: 10, camadas: 7, total: 70 };
const raia = { tipo: "ALTURA_MAX_CM" as const, alturaMaxCm: 150 };
const entrada = { base, regra: null, existente: null, alturaEmpilhadaCm: null, alturaPaleteVazioCm: 15 };

test("exemplo numerico: limite 150, palete 15", () => {
  assert.equal(camadasPorAltura(150, 15, 26), 5);
  assert.equal(camadasPorAltura(150, 15, 36), 3);
});

test("NENHUMA: norma cheia da planilha", () => {
  assert.deepEqual(resolverNorma(entrada), { status: "OK", fonte: "BASE", lastro: 10, camadas: 7, total: 70, motivo: null });
});

test("ALTURA_MENOS_N tira N camadas", () => {
  const r = resolverNorma({ ...entrada, regra: { tipo: "ALTURA_MENOS_N", n: 1 } });
  assert.deepEqual(r, { status: "OK", fonte: "BASE", lastro: 10, camadas: 6, total: 60, motivo: null });
});

test("ALTURA_MAX_CM com norma confirmada: confirmada vence tudo", () => {
  const r = resolverNorma({ ...entrada, regra: raia, alturaEmpilhadaCm: 26, existente: { lastro: 8, camadas: 4, total: 32, origem: "CONFIRMADA" } });
  assert.deepEqual(r, { status: "OK", fonte: "CONFIRMADA", lastro: 8, camadas: 4, total: 32, motivo: null });
});

test("ALTURA_MAX_CM com altura empilhada: calcula", () => {
  assert.deepEqual(resolverNorma({ ...entrada, regra: raia, alturaEmpilhadaCm: 26 }),
    { status: "OK", fonte: "CALCULADA", lastro: 10, camadas: 5, total: 50, motivo: null });
  assert.deepEqual(resolverNorma({ ...entrada, regra: raia, alturaEmpilhadaCm: 36 }),
    { status: "OK", fonte: "CALCULADA", lastro: 10, camadas: 3, total: 30, motivo: null });
});

test("ALTURA_MAX_CM nunca passa das camadas da norma base", () => {
  const r = resolverNorma({ ...entrada, base: { lastro: 10, camadas: 4, total: 40 }, regra: raia, alturaEmpilhadaCm: 26 });
  assert.equal(r.status === "OK" && r.camadas, 4);
});

test("ALTURA_MAX_CM sem altura empilhada fica pendente", () => {
  const r = resolverNorma({ ...entrada, regra: raia });
  assert.equal(r.status, "PENDENTE_CONFIRMACAO");
  assert.equal(r.fonte, null);
});

test("norma existente que nao e confirmada nao vence", () => {
  const r = resolverNorma({ ...entrada, existente: { lastro: 1, camadas: 1, total: 1, origem: "MANUAL" } });
  assert.equal(r.status === "OK" && r.total, 70);
});

test("sem norma base e sem regra de altura: SEM_NORMA", () => {
  assert.equal(resolverNorma({ ...entrada, base: null }).status, "SEM_NORMA");
});

test("regra do fornecedor vence a geral e vale pela raiz do CNPJ", () => {
  const regras = [
    { clienteCnpjRaiz: "06626253", fornecedorCnpj: "", tipo: "NENHUMA" as const },
    { clienteCnpjRaiz: "06626253", fornecedorCnpj: "11222333000144", tipo: "ALTURA_MENOS_N" as const, n: 1 },
  ];
  assert.equal(raizCnpj("06.626.253/0579-35"), "06626253");
  assert.equal(escolherRegra(regras, "06626253057935", "11.222.333/0001-44")?.tipo, "ALTURA_MENOS_N");
  assert.equal(escolherRegra(regras, "06626253000199", "99999999000199")?.tipo, "NENHUMA");
  assert.equal(escolherRegra(regras, "12345678000199", "11222333000144"), null);
});
