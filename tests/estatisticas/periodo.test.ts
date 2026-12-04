import { test } from "node:test";
import assert from "node:assert/strict";
import {
  diasNoIntervalo, hojeISO, intervaloAnterior, intervaloDoPreset, pct, somarDias, validarIntervalo, variacao,
} from "../../src/lib/estatisticas/periodo";

// 04/12/2026 01:30 UTC = 03/12/2026 22:30 em Brasilia
const AGORA = new Date("2026-12-04T01:30:00Z");

test("hoje e o dia de Brasilia, nao o UTC", () => {
  assert.equal(hojeISO(AGORA), "2026-12-03");
});

test("presets", () => {
  assert.deepEqual(intervaloDoPreset("30d", AGORA), { inicio: "2026-11-04", fim: "2026-12-03" });
  assert.equal(diasNoIntervalo(intervaloDoPreset("30d", AGORA)), 30);
  assert.deepEqual(intervaloDoPreset("mes", AGORA), { inicio: "2026-12-01", fim: "2026-12-03" });
  assert.deepEqual(intervaloDoPreset("mes_anterior", AGORA), { inicio: "2026-11-01", fim: "2026-11-30" });
  assert.deepEqual(intervaloDoPreset("mes_anterior", new Date("2026-03-10T12:00:00Z")), { inicio: "2026-02-01", fim: "2026-02-28" });
});

test("periodo anterior tem o mesmo tamanho e encosta no atual", () => {
  assert.deepEqual(intervaloAnterior({ inicio: "2026-11-04", fim: "2026-12-03" }), { inicio: "2026-10-05", fim: "2026-11-03" });
  assert.deepEqual(intervaloAnterior({ inicio: "2026-12-01", fim: "2026-12-01" }), { inicio: "2026-11-30", fim: "2026-11-30" });
});

test("validacao da URL", () => {
  assert.deepEqual(validarIntervalo("2026-01-01", "2026-01-31"), { inicio: "2026-01-01", fim: "2026-01-31" });
  assert.equal(validarIntervalo("2026-02-30", "2026-03-01"), null);
  assert.equal(validarIntervalo("2026-03-01", "2026-02-01"), null);
  assert.equal(validarIntervalo("2020-01-01", "2026-01-01"), null);
  assert.equal(validarIntervalo("ontem", "hoje"), null);
  assert.equal(validarIntervalo(null, "2026-01-01"), null);
});

test("aritmetica de dias atravessa mes e ano", () => {
  assert.equal(somarDias("2026-12-31", 1), "2027-01-01");
  assert.equal(somarDias("2026-03-01", -1), "2026-02-28");
});

test("variacao e percentual", () => {
  assert.equal(variacao(120, 100), 20);
  assert.equal(variacao(90, 100), -10);
  assert.equal(variacao(5, 0), null);
  assert.equal(pct(761, 1002), 75.9);
  assert.equal(pct(1, 0), null);
});
