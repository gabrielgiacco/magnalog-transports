import { test } from "node:test";
import assert from "node:assert/strict";
import { deslocar, diaValido, hojeSP, periodoDe } from "../../src/lib/periodo-portal";

test("semana vai de domingo a sabado, inclusive quando o dia e domingo ou sabado", () => {
  assert.deepEqual(periodoDe("semana", "2026-12-11"), { de: "2026-12-06", ate: "2026-12-12", rotulo: "Semana de 06/12 a 12/12/2026" });
  assert.equal(periodoDe("semana", "2026-12-06").de, "2026-12-06");
  assert.equal(periodoDe("semana", "2026-12-12").ate, "2026-12-12");
  assert.deepEqual(periodoDe("semana", "2026-12-31"), { de: "2026-12-27", ate: "2027-01-02", rotulo: "Semana de 27/12 a 02/01/2027" });
});

test("quinzena do mes: 1 a 15 e 16 ao ultimo dia", () => {
  assert.deepEqual(periodoDe("quinzena", "2026-12-11"), { de: "2026-12-01", ate: "2026-12-15", rotulo: "1ª quinzena de dez/2026 (01/12 a 15/12)" });
  assert.deepEqual(periodoDe("quinzena", "2026-12-16"), { de: "2026-12-16", ate: "2026-12-31", rotulo: "2ª quinzena de dez/2026 (16/12 a 31/12)" });
  assert.equal(periodoDe("quinzena", "2028-02-20").ate, "2028-02-29");
});

test("setas andam um periodo inteiro, atravessando mes e ano", () => {
  assert.equal(deslocar("semana", "2026-12-11", -1), "2026-12-05");
  assert.equal(deslocar("semana", "2026-12-11", 1), "2026-12-13");
  assert.equal(periodoDe("quinzena", deslocar("quinzena", "2026-12-03", -1)).de, "2026-11-16");
  assert.equal(periodoDe("quinzena", deslocar("quinzena", "2026-12-20", 1)).de, "2027-01-01");
});

test("dia de hoje em Brasilia e validacao do parametro", () => {
  assert.equal(hojeSP(new Date("2026-12-12T02:00:00Z")), "2026-12-11");
  assert.ok(diaValido("2026-12-11"));
  assert.ok(!diaValido("11/12/2026"));
  assert.ok(!diaValido(null));
});
