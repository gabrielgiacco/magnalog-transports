import { test } from "node:test";
import assert from "node:assert/strict";
import {
  atalhoDoIntervalo, diasDoMes, fecharIntervalo, filtroDeDia, hojeIso, periodoDoAtalho, rotuloIntervalo,
} from "../../src/lib/periodo-filtro";

const HOJE = "2026-12-15"; // terca

test("atalhos: semana de domingo a sabado e meses", () => {
  assert.deepEqual(periodoDoAtalho("estaSemana", HOJE), { de: "2026-12-13", ate: "2026-12-19" });
  assert.deepEqual(periodoDoAtalho("semanaPassada", HOJE), { de: "2026-12-06", ate: "2026-12-12" });
  assert.deepEqual(periodoDoAtalho("ontem", HOJE), { de: "2026-12-14", ate: "2026-12-14" });
  assert.deepEqual(periodoDoAtalho("esteMes", HOJE), { de: "2026-12-01", ate: "2026-12-31" });
  assert.deepEqual(periodoDoAtalho("mesPassado", "2026-01-10"), { de: "2025-12-01", ate: "2025-12-31" });
});

test("rotulo da pilula", () => {
  assert.equal(rotuloIntervalo({ de: "2026-12-13", ate: "2026-12-19" }, HOJE), "esta semana");
  assert.equal(rotuloIntervalo({ de: "2026-12-02", ate: "2026-12-09" }, HOJE), "02/12 – 09/12");
  assert.equal(rotuloIntervalo({ de: "2026-12-02", ate: "2026-12-02" }, HOJE), "02/12");
  assert.equal(rotuloIntervalo({ de: "2025-11-02", ate: "" }, HOJE), "desde 02/11/25");
  assert.equal(rotuloIntervalo({ de: "", ate: "2026-12-09" }, HOJE), "até 09/12");
  assert.equal(atalhoDoIntervalo({ de: "2026-12-02", ate: "2026-12-09" }, HOJE), null);
});

test("filtro do Prisma inclui o ultimo dia inteiro e ignora lixo", () => {
  const f = filtroDeDia("2026-12-13", "2026-12-19")!;
  assert.equal(f.gte!.toISOString(), "2026-12-13T00:00:00.000Z");
  assert.equal(f.lt!.toISOString(), "2026-12-20T00:00:00.000Z");
  assert.ok(new Date("2026-12-19T15:00:00Z") < f.lt!); // entregue gravada as 15h UTC entra
  assert.equal(filtroDeDia("13/12/2026", "x"), null);
  assert.equal(filtroDeDia("", null), null);
});

test("calendario de dezembro/2026 comeca na terca", () => {
  const dias = diasDoMes(2026, 11);
  assert.deepEqual(dias.slice(0, 3), [null, null, "2026-12-01"]);
  assert.equal(dias.length, 33);
  assert.deepEqual(fecharIntervalo("2026-12-19", "2026-12-13"), { de: "2026-12-13", ate: "2026-12-19" });
});

test("hoje no fuso de Sao Paulo", () => {
  assert.equal(hojeIso(new Date("2026-12-16T02:30:00Z")), "2026-12-15");
});
