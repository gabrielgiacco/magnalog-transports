import { test } from "node:test";
import assert from "node:assert/strict";
import { proximoNumeroSequencial } from "../../src/lib/financeiro/numeracao";

test("sem registros comeca em 00001", () => {
  assert.equal(proximoNumeroSequencial([], "FAT-", 5), "FAT-00001");
});

test("usa o maior existente, nao a contagem (buracos de exclusao nao colidem)", () => {
  assert.equal(proximoNumeroSequencial(["FAT-00001", "FAT-00003"], "FAT-", 5), "FAT-00004");
});

test("ignora outros prefixos e sufixos nao numericos", () => {
  assert.equal(proximoNumeroSequencial(["ARM-00009", "FAT-ABC", "FAT-00002"], "FAT-", 5), "FAT-00003");
});

test("passar da largura cresce sem truncar", () => {
  assert.equal(proximoNumeroSequencial(["FAT-99999"], "FAT-", 5), "FAT-100000");
});
