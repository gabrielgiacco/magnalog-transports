import { test } from "node:test";
import assert from "node:assert/strict";
import { parseNfseXml } from "../../src/lib/nfse-parser";

function nfseXml(valores: { valorServicos: string; valorIss: string; aliquota: string }) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<CompNfse xmlns="http://www.abrasf.org.br/nfse.xsd">
  <Nfse>
    <InfNfse>
      <Numero>1707</Numero>
      <CodigoVerificacao>ABC123</CodigoVerificacao>
      <DataEmissao>2026-03-10T10:00:00</DataEmissao>
      <Servico>
        <Valores>
          <ValorServicos>${valores.valorServicos}</ValorServicos>
          <ValorIss>${valores.valorIss}</ValorIss>
          <Aliquota>${valores.aliquota}</Aliquota>
        </Valores>
        <Discriminacao>FRETE REFERENTE A NF 105843</Discriminacao>
      </Servico>
      <PrestadorServico>
        <IdentificacaoPrestador><Cnpj>12.345.678/0001-90</Cnpj></IdentificacaoPrestador>
        <RazaoSocial>MAGNALOG TRANSPORTES LTDA</RazaoSocial>
      </PrestadorServico>
      <TomadorServico>
        <IdentificacaoTomador><CpfCnpj><Cnpj>98.765.432/0001-10</Cnpj></CpfCnpj></IdentificacaoTomador>
        <RazaoSocial>EMBARCADOR EXEMPLO SA</RazaoSocial>
      </TomadorServico>
    </InfNfse>
  </Nfse>
</CompNfse>`;
}

test("ValorServicos com ponto decimal (padrao XML) vira 47005, nao 4700500", () => {
  const p = parseNfseXml(nfseXml({ valorServicos: "47005.00", valorIss: "0", aliquota: "2.00" }));
  assert.equal(p.valorServicos, 47005);
  assert.equal(p.valorIss, 0);
  assert.equal(p.aliquota, 2);
});

test("ValorIss e aliquota com centavos e ponto decimal", () => {
  const p = parseNfseXml(nfseXml({ valorServicos: "1234.56", valorIss: "24.69", aliquota: "2.0000" }));
  assert.equal(p.valorServicos, 1234.56);
  assert.equal(p.valorIss, 24.69);
  assert.equal(p.aliquota, 2);
});

test("valor com milhar e decimal no formato brasileiro (47.005,00) tambem vira 47005", () => {
  const p = parseNfseXml(nfseXml({ valorServicos: "47.005,00", valorIss: "0,00", aliquota: "2,00" }));
  assert.equal(p.valorServicos, 47005);
  assert.equal(p.aliquota, 2);
});

test("valor inteiro sem separador continua igual", () => {
  const p = parseNfseXml(nfseXml({ valorServicos: "5000", valorIss: "100", aliquota: "2" }));
  assert.equal(p.valorServicos, 5000);
  assert.equal(p.valorIss, 100);
  assert.equal(p.aliquota, 2);
});
