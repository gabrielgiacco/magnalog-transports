import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCTeXML, pesoDaCarga } from "../../src/lib/cte-parser";
import { consolidarCtes, checklistCiot, textoParaCopiar, cteParaCiot, numeroCiotValido, type CteCiot, type DadosContratacao } from "../../src/lib/ciot/operacao";

const chave = (n: number) => `5226121234567800019957001000000${String(n).padStart(3, "0")}1000000${String(n).padStart(3, "0")}`.slice(0, 44);

function xmlCte(n: number, destino: { cod: string; nome: string }, peso: string, vCarga: string) {
  return `<?xml version="1.0"?><cteProc><CTe><infCte Id="CTe${chave(n)}" versao="4.00">
  <ide><nCT>${n}</nCT><serie>1</serie><dhEmi>2026-12-14T08:00:00-03:00</dhEmi>
    <cMunIni>5208707</cMunIni><xMunIni>GOIANIA</xMunIni><UFIni>GO</UFIni>
    <cMunFim>${destino.cod}</cMunFim><xMunFim>${destino.nome}</xMunFim><UFFim>GO</UFFim></ide>
  <emit><CNPJ>12345678000199</CNPJ><xNome>MAGNALOG</xNome></emit>
  <rem><CNPJ>11111111000111</CNPJ><xNome>UNICHARM</xNome></rem>
  <dest><CNPJ>22222222000122</CNPJ><xNome>CLIENTE ${n}</xNome></dest>
  <vPrest><vTPrest>350.00</vTPrest></vPrest>
  <infCTeNorm>
    <infCarga><vCarga>${vCarga}</vCarga><proPred>FRALDAS</proPred>
      <infQ><cUnid>03</cUnid><tpMed>VOLUMES</tpMed><qCarga>120</qCarga></infQ>
      <infQ><cUnid>01</cUnid><tpMed>PESO BRUTO</tpMed><qCarga>${peso}</qCarga></infQ>
    </infCarga>
    <infDoc><infNFe><chave>52261211111111000111550010001153671000000001</chave></infNFe></infDoc>
    <infModal versaoModal="4.00"><rodo><RNTRC>12345678</RNTRC></rodo></infModal>
  </infCTeNorm>
</infCte></CTe></cteProc>`;
}

const ANAPOLIS = { cod: "5201108", nome: "ANAPOLIS" };
const TRINDADE = { cod: "5221403", nome: "TRINDADE" };

function cteCiot(n: number, destino: { cod: string; nome: string }, peso: string, vCarga: string): CteCiot {
  return cteParaCiot(parseCTeXML(xmlCte(n, destino, peso, vCarga)));
}

const dados: DadosContratacao = {
  contratadoDoc: "123.456.789-09", contratadoNome: "JOSE AGREGADO", rntrc: "012345678",
  motoristaNome: "JOSE AGREGADO", motoristaCpf: "12345678909", placaTracao: "abc1d23", placasReboque: ["XYZ9876"],
  valorFrete: 900, valorPedagio: 45.5, adiantamento: 400,
};

test("parser le municipios, peso bruto em kg, valor da carga e RNTRC", () => {
  const p = parseCTeXML(xmlCte(7, ANAPOLIS, "1534.250", "48210.90"));
  assert.deepEqual(p.municipioInicio, { ibge: "5208707", nome: "GOIANIA", uf: "GO" });
  assert.deepEqual(p.municipioFim, { ibge: "5201108", nome: "ANAPOLIS", uf: "GO" });
  assert.equal(p.pesoKg, 1534.25);
  assert.equal(p.valorCarga, 48210.9);
  assert.equal(p.rntrc, "12345678");
  assert.equal(p.produtoPredominante, "FRALDAS");
});

test("peso: tonelada vira kg; sem medida de peso da 0", () => {
  assert.equal(pesoDaCarga({ cUnid: "02", tpMed: "PESO BRUTO", qCarga: "1.5" }), 1500);
  assert.equal(pesoDaCarga([{ cUnid: "03", tpMed: "VOLUMES", qCarga: "10" }]), 0);
  assert.equal(pesoDaCarga(undefined), 0);
});

test("CT-es fracionados viram viagens por par origem-destino e repetido e ignorado", () => {
  const a = cteCiot(1, ANAPOLIS, "1000", "10000");
  const c = consolidarCtes([a, cteCiot(2, ANAPOLIS, "500.5", "5000.10"), cteCiot(3, TRINDADE, "200", "2000"), a]);
  assert.equal(c.ctes.length, 3);
  assert.deepEqual(c.duplicadas, ["1"]);
  assert.equal(c.viagens.length, 2);
  assert.equal(c.viagens[0].chaves.length, 2);
  assert.equal(c.viagens[0].pesoKg, 1500.5);
  assert.equal(c.pesoKg, 1700.5);
  assert.equal(c.valorCarga, 17000.1);
  assert.equal(c.valorFreteCtes, 1050);
  assert.deepEqual(c.emitentes, ["12345678000199"]);
});

test("checklist: dados completos nao tem pendencia", () => {
  const c = consolidarCtes([cteCiot(1, ANAPOLIS, "1000", "10000"), cteCiot(2, TRINDADE, "800", "8000")]);
  assert.deepEqual(checklistCiot(c, dados).pendencias, []);
});

test("checklist: aponta o que falta", () => {
  const c = consolidarCtes([]);
  const r = checklistCiot(c, { ...dados, contratadoDoc: "", rntrc: "12", motoristaCpf: "", placaTracao: "", valorFrete: 0, adiantamento: 10 });
  assert.equal(r.pendencias.length, 7);
});

test("texto para copiar traz contratado, saldo e as chaves por viagem", () => {
  const c = consolidarCtes([cteCiot(1, ANAPOLIS, "1000", "10000")]);
  const t = textoParaCopiar(c, dados);
  assert.match(t, /CONTRATADO: JOSE AGREGADO/);
  assert.match(t, /SALDO: R\$\s500,00/);
  assert.match(t, /VIAGEM 1: GOIANIA\/GO \(5208707\) → ANAPOLIS\/GO \(5201108\)/);
  assert.ok(t.includes(c.ctes[0].chave));
});

test("numero do CIOT: 12 ou 16 digitos, ignorando pontuacao", () => {
  assert.equal(numeroCiotValido("1234.5678.9012"), "123456789012");
  assert.equal(numeroCiotValido("123456789012/3456"), "1234567890123456");
  assert.equal(numeroCiotValido("12345"), null);
});
