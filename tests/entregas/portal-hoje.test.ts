import { test } from "node:test";
import assert from "node:assert/strict";
import { grupoDoDia, inicioDoDia } from "../../src/lib/portal-hoje";

const base = { dataDevolucaoFabrica: null, concluidaHoje: false, temCanhoto: false };

test("em andamento aparece pelo status atual, mesmo sem mudanca hoje", () => {
  assert.equal(grupoDoDia({ ...base, status: "EM_SEPARACAO" }), "EM_SEPARACAO");
  assert.equal(grupoDoDia({ ...base, status: "CARREGADO" }), "CARREGADO");
  assert.equal(grupoDoDia({ ...base, status: "EM_ROTA" }), "EM_ROTA");
  assert.equal(grupoDoDia({ ...base, status: "PROGRAMADO" }), null);
  assert.equal(grupoDoDia({ ...base, status: "OCORRENCIA", concluidaHoje: true }), null);
});

test("concluida so conta hoje; canhoto decide entre entregue e finalizada", () => {
  assert.equal(grupoDoDia({ ...base, status: "FINALIZADO" }), null);
  assert.equal(grupoDoDia({ ...base, status: "FINALIZADO", concluidaHoje: true }), "ENTREGUE");
  assert.equal(grupoDoDia({ ...base, status: "ENTREGUE", concluidaHoje: true, temCanhoto: true }), "FINALIZADA");
});

test("devolvida a fabrica fica fora do quadro", () => {
  assert.equal(
    grupoDoDia({ status: "FINALIZADO", concluidaHoje: true, temCanhoto: true, dataDevolucaoFabrica: "2026-12-11T12:00:00Z" }),
    null,
  );
});

test("o dia vira a meia-noite de Brasilia, nao a de UTC", () => {
  assert.equal(inicioDoDia(new Date("2026-12-12T01:30:00Z")).toISOString(), "2026-12-11T03:00:00.000Z");
  assert.equal(inicioDoDia(new Date("2026-12-12T03:30:00Z")).toISOString(), "2026-12-12T03:00:00.000Z");
});
