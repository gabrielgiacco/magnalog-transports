import { test } from "node:test";
import assert from "node:assert/strict";
import { ratearCobrancaTransportadora } from "../../src/lib/financeiro/cobranca-transportadora";

const entregas = new Map([
  ["e1", { quantidadePaletes: 2, valorArmazenagem: 10, valorDescarga: 5, valorDiaria: 0 }],
  ["e2", { quantidadePaletes: 0, valorArmazenagem: 0, valorDescarga: 0, valorDiaria: 0 }],
]);

test("percentual por entrega; extras e taxa uma vez por entrega; entrega ja faturada e pulada", () => {
  const parcelas = ratearCobrancaTransportadora({
    ctes: [
      { id: "c1", valorReceber: 100, entregaIds: ["e1", "e2"] },
      { id: "c2", valorReceber: 60, entregaIds: ["e1"] },
    ],
    entregas,
    percentualCTE: 20,
    taxaEntrega: 100,
    valorPaleteFixo: 7,
    jaFaturadas: new Set(["e2"]),
  });
  assert.deepEqual(parcelas, [
    {
      entregaId: "e1", cteId: "c1", valorPercentualCTE: 10, valorTaxaEntrega: 100,
      valorPaletizacao: 14, valorArmazenagem: 10, valorDescarga: 5, valorDiaria: 0, subtotal: 139,
    },
    {
      entregaId: "e1", cteId: "c2", valorPercentualCTE: 12, valorTaxaEntrega: 0,
      valorPaletizacao: 0, valorArmazenagem: 0, valorDescarga: 0, valorDiaria: 0, subtotal: 12,
    },
  ]);
});

test("entrega ja faturada nao gera parcela nenhuma", () => {
  const parcelas = ratearCobrancaTransportadora({
    ctes: [{ id: "c1", valorReceber: 100, entregaIds: ["e2"] }],
    entregas,
    percentualCTE: 20,
    taxaEntrega: 100,
    valorPaleteFixo: 7,
    jaFaturadas: new Set(["e2"]),
  });
  assert.deepEqual(parcelas, []);
});
