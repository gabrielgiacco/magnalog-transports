import { test } from "node:test";
import assert from "node:assert/strict";
import { casarProdutos } from "../../src/lib/paletizacao/casar";
import { prepararNormas, LinhaPlanilha } from "../../src/lib/paletizacao/planilha";
import { avaliarLinha, linhaDeCasamento } from "../../src/lib/paletizacao/revisao";

const linha = (codigo: string | null, descricao: string, lastro: number | null, camadas: number | null, total: number | null): LinhaPlanilha =>
  ({ origem: "x", codigo, descricao, lastro, camadas, total, caixaAlturaCm: null, caixaLarguraCm: null, caixaComprimentoCm: null });
const ctx = { naCarga: true, regra: null, existente: null, alturaEmpilhadaCm: null, alturaPaleteVazioCm: 15 };
const casar = (descricao: string, ...linhas: LinhaPlanilha[]) => casarProdutos([{ codigo: "100", descricao }], prepararNormas(linhas))[0];

test("confianca alta vem marcada e sem revisar", () => {
  const l = linhaDeCasamento(casar("X", linha("100", "X", 10, 6, 60)), ctx);
  assert.equal(l.marcada, true);
  assert.equal(avaliarLinha(l, 15).revisar, false);
});

test("confianca baixa vem desmarcada e em revisar", () => {
  const l = linhaDeCasamento(casar("LENCO 48UN", linha("9", "DN XG24", 12, 5, 60)), ctx);
  assert.equal(l.marcada, false);
  assert.equal(avaliarLinha(l, 15).revisar, true);
});

test("planilha com total que nao fecha: revisar e mostra os numeros da planilha", () => {
  const l = linhaDeCasamento(casar("X", linha("100", "X", 12, 5, 61)), ctx);
  const a = avaliarLinha(l, 15);
  assert.equal(a.revisar, true);
  assert.equal(l.lastro, 12);
  assert.ok(a.motivos.some((m) => m.includes("total ≠ lastro × camadas")));
});

test("cliente com limite de altura e sem altura da caixa: pendente do conferente", () => {
  const l = linhaDeCasamento(casar("X", linha("100", "X", 10, 6, 60)), { ...ctx, regra: { tipo: "ALTURA_MAX_CM", alturaMaxCm: 150 } });
  const a = avaliarLinha(l, 15);
  assert.equal(a.final.status, "PENDENTE_CONFIRMACAO");
  assert.equal(a.revisar, true);
  assert.equal(l.marcada, false);
  assert.ok(a.motivos.includes("Pendente de confirmação do conferente"));
});

test("norma confirmada pelo conferente e mantida e nao vem marcada", () => {
  const existente = { lastro: 8, camadas: 4, total: 32, origem: "CONFIRMADA" };
  const l = linhaDeCasamento(casar("X", linha("100", "X", 10, 6, 60)), { ...ctx, existente });
  const a = avaliarLinha(l, 15);
  assert.equal(a.mantida, true);
  assert.equal(a.revisar, false);
  assert.equal(l.marcada, false);
  assert.equal(a.final.status === "OK" && a.final.total, 32);
});

test("norma atual diferente da planilha aparece como mudanca; igual nao", () => {
  const casamento = casar("X", linha("100", "X", 10, 6, 60));
  const diferente = linhaDeCasamento(casamento, { ...ctx, existente: { lastro: 8, camadas: 5, total: 40, origem: "MANUAL" } });
  const igual = linhaDeCasamento(casamento, { ...ctx, existente: { lastro: 10, camadas: 6, total: 60, origem: "MANUAL" } });
  assert.equal(avaliarLinha(diferente, 15).muda, true);
  assert.equal(avaliarLinha(igual, 15).muda, false);
  assert.equal(avaliarLinha(linhaDeCasamento(casamento, ctx), 15).muda, false);
});

test("editar lastro/camadas recalcula a norma final", () => {
  const l = linhaDeCasamento(casar("X", linha("100", "X", 10, 6, 60)), { ...ctx, regra: { tipo: "ALTURA_MENOS_N", n: 1 } });
  const a = avaliarLinha({ ...l, lastro: 12 }, 15);
  assert.equal(a.final.status === "OK" && a.final.total, 60);
});
