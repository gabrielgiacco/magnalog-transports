import { test } from "node:test";
import assert from "node:assert/strict";
import { emCaixas, emPaletes, textoDiferenca, textoPaletes } from "../../src/lib/conferencia-palete";

test("1152 cx na norma 56 = 20 paletes + ponta de 32", () => {
  assert.deepEqual(emPaletes(1152, 56), { paletes: 20, ponta: 32 });
  assert.equal(textoPaletes(1152, 56), "20 paletes + ponta de 32 cx");
  assert.equal(emCaixas({ paletes: 20, ponta: 32 }, 56), 1152);
});

test("so paletes cheios, so ponta e sem norma", () => {
  assert.equal(textoPaletes(168, 56), "3 paletes");
  assert.equal(textoPaletes(10, 56), "ponta de 10 cx");
  assert.equal(textoPaletes(1320, null), "1.320 cx");
  assert.deepEqual(emPaletes(40, null), { paletes: 0, ponta: 40 });
  assert.equal(emCaixas({ paletes: 5, ponta: 40 }, null), 40); // sem norma conta so caixas
});

test("diferenca por extenso", () => {
  assert.equal(textoDiferenca(1152, 1152, 56), null);
  assert.equal(textoDiferenca(1096, 1152, 56), "faltam 56 cx (1 palete)");
  assert.equal(textoDiferenca(1155, 1152, 56), "sobram 3 cx");
});
