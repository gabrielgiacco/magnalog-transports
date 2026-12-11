import { test } from "node:test";
import assert from "node:assert/strict";
import { extrairNumeros, situacao, textoPosicao, type LinhaPosicao } from "../../src/lib/posicao-notas";

const base: LinhaPosicao = {
  id: "a", nfs: ["1674301", "1674302"], fornecedores: ["SOFTYS"], cliente: "MULTICANAL", volumes: 520, peso: 8400,
  status: "PROGRAMADO", dataChegada: "2026-10-08T00:00:00Z", dataAgendada: null, dataEntrega: null,
  dataDevolucaoFabrica: null, temCanhoto: false,
};
const hoje = new Date("2026-12-11T15:00:00Z");

test("extrai NFs do texto colado, sem repetir e sem confundir com data", () => {
  const texto = "Bom dia, posição de 08/12/2026: NF 1.674.301, 1674302;1674302\n0084529 / 1674303";
  assert.deepEqual(extrairNumeros(texto), ["1674301", "1674302", "84529", "1674303"]);
});

test("notas separadas por barra nao viram data; chave de acesso vira o numero", () => {
  assert.deepEqual(extrairNumeros("1674301/1674302"), ["1674301", "1674302"]);
  const chave = "35" + "2612" + "12345678000199" + "55" + "001" + "001674301" + "1" + "12345678" + "9";
  assert.deepEqual(extrairNumeros(chave), ["1674301"]);
});

test("situacao: canhoto so na entregue, devolvida nao sai como entregue", () => {
  const entregue = { ...base, status: "FINALIZADO", dataEntrega: "2026-12-09T12:00:00Z" };
  assert.equal(situacao(entregue), "Entregue em 09/12/2026");
  assert.equal(situacao({ ...entregue, temCanhoto: true }), "Entregue em 09/12/2026 (canhoto já anexado)");
  assert.equal(
    situacao({ ...entregue, temCanhoto: true, dataDevolucaoFabrica: "2026-12-09T12:00:00Z" }),
    "Devolvido à fábrica em 09/12/2026",
  );
  assert.equal(situacao({ ...base, temCanhoto: true }), "Programado");
});

test("um fornecedor: vai no topo; campo vazio nao aparece", () => {
  assert.equal(
    textoPosicao([base], { a: " Aguardando\n*agenda* " }, hoje),
    "*POSIÇÃO DE NOTAS - 11/12/2026*\nFornecedor: SOFTYS\n\n" +
      "*NF 1674301, 1674302*\nCliente: MULTICANAL\n520 volumes | 8.400 kg\nChegada: 08/10/2026\nStatus: Programado\nPosição: *Aguardando agenda*",
  );
});

test("fornecedores diferentes: sai em cada bloco", () => {
  const t = textoPosicao([base, { ...base, id: "b", nfs: ["9"], fornecedores: ["OUTRO"] }], {}, hoje);
  assert.ok(t.startsWith("*POSIÇÃO DE NOTAS - 11/12/2026*\n\n*NF"));
  assert.ok(t.includes("*NF 9*\nFornecedor: OUTRO"));
  assert.ok(!t.includes("Posição:"));
});
