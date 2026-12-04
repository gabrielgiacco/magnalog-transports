import { test } from "node:test";
import assert from "node:assert/strict";
import { feicoes, palavraCasa, sugerirVinculos, ProdutoAvaria } from "../../src/lib/avaria/casar-nfd";

const prod = (id: string, descricao: string, quantidadeAvaria: number): ProdutoAvaria => ({ id, descricao, quantidadeAvaria });
const casou = (itens: { descricao: string; quantidade: number }[], produtos: ProdutoAvaria[]) =>
  sugerirVinculos(itens, produtos).map((s) => s.produtoId);

test("abreviacoes: subsequencia com a mesma primeira letra", () => {
  assert.ok(palavraCasa("MGA", "MEGA"));
  assert.ok(palavraCasa("JBI", "JUMBINHO"));
  assert.ok(palavraCasa("HIP", "HIPER"));
  assert.ok(palavraCasa("VD", "VERDE"));
  assert.ok(!palavraCasa("MEGA", "HIPER"));
  assert.ok(!palavraCasa("AQUA", "PISCINA"));
});

test("feicoes le tamanho solto, colado e duplo", () => {
  assert.deepEqual(Array.from(feicoes("FRALDA BABYSEC PISCINA M/G 8UN").tamanhos).sort(), ["G", "M"]);
  assert.deepEqual(Array.from(feicoes("FRALDA BABYSEC AQUA M E G 4X8").tamanhos).sort(), ["G", "M"]);
  assert.deepEqual(Array.from(feicoes("MPOKO FRALDA CALCA GG  XG52X2").tamanhos).sort(), ["G", "XG"]);
  assert.deepEqual(Array.from(feicoes("BUMMIS PANTS EG 26X06").tamanhos), ["XG"]);
  assert.ok(feicoes("FRALDA BABYSEC ULT SHRT MGA XG 6X20 IMP").numeros.has(20));
});

test("NF 359296 (Babysec): tamanho, unidades e quantidade", () => {
  const produtos = [
    prod("209799", "FRALDA BABYSEC PRM SHRT MGA XXG 6X20 IMP", 2),
    prod("209976", "FRALDA BABYSEC AQUA G E XG 4X8", 2),
    prod("209975", "FRALDA BABYSEC AQUA M E G 4X8", 120),
    prod("209881", "FRALDA BABYSEC ULTRA HIPER XXG 2X48", 40),
    prod("209657", "FRALDA BABYSEC ULTRA JUMBO G 8X22", 4),
    prod("209972", "FRALDA BABYSEC ULT SHRT MGA XG 6X20 IMP", 15),
    prod("209970", "FRALDA BABYSEC ULT SHRT MGA XXG 6X20 IMP", 30),
    prod("209797", "FRALDA BABYSEC PRM SHRT MGA M 6X30", 9),
    prod("209681", "FRALDA BABYSEC ULTRA MEGA XG 6X30", 2),
  ];
  const r = casou([
    { descricao: "FRALDA BABYSEC ULTRASEC HIPER XG 56UN", quantidade: 42 },
    { descricao: "FRALDA BABYSEC PISCINA M/G 8UN", quantidade: 120 },
    { descricao: "FRALDA BABYSEC PANTS MEGA XXG 20UN", quantidade: 1 },
    { descricao: "FRALDA BABYSEC PANTS MEGA M 30UN", quantidade: 8 },
  ], produtos);
  assert.equal(r[1], "209975");
  assert.equal(r[3], "209797");
  assert.notEqual(r[0], "209881"); // HIPER XXG 48 nao e HIPER XG 56
});

test("AVR-00062: varias NFDs, cada item no seu produto", () => {
  const produtos = [
    prod("209876", "FRALDA BABYSEC ULTRA SHRT JUMBINHO M8X16", 1),
    prod("209934", "FRALDA BBS ULT SHRT MGA XXXG 6X16 IMP", 2),
    prod("209971", "FRALDA BABYSEC ULT SHRT JBI XXG 8X12 IMP", 1),
    prod("209973", "FRALDA BABYSEC ULT SHRT JBI XG 8X12 IMP", 5),
    prod("209679", "FRALDA BABYSEC ULTRA MEGA M 6X38", 2),
    prod("209690", "FRALDA BABYSEC ULTRA HIPER G 2X60", 2),
    prod("209974", "FRALDA BABYSEC AQUA P E M 4X9", 2),
    prod("209972", "FRALDA BABYSEC ULT SHRT MGA XG 6X20 IMP", 42),
  ];
  assert.deepEqual(casou([{ descricao: "FRALDA BABYSEC ULTRASEC PANTS JUMBINHO M 16UN FD/0008/PT", quantidade: 1 }], produtos), ["209876"]);
  assert.deepEqual(casou([
    { descricao: "FRALDA BABYSEC ULTRASEC PANTS MEGA XG 20UN FD/0006/PT", quantidade: 42 },
    { descricao: "FRALDA BABYSEC ULTRASEC PANTS JUMBINHO XXG 12UN FD/0008/PT", quantidade: 1 },
  ], produtos), ["209972", "209971"]);
  assert.deepEqual(casou([
    { descricao: "FRALDA BABYSEC ULTRASEC MEGA M 38UN FD/0006/PT", quantidade: 2 },
    { descricao: "FRALDA BABYSEC ULTRASEC HIPER G 60UN FD/0002/PT", quantidade: 2 },
  ], produtos), ["209679", "209690"]);
  assert.deepEqual(casou([{ descricao: "FRALDA BABYSEC ULTRASEC PANTS MEGA XXXG 16UN FD/0006/PT", quantidade: 1 }], produtos), ["209934"]);
});

test("bebida (Cereser): quantidade proporcional ao pacote e eliminacao", () => {
  const produtos = [
    prod("3536", "BEB GASEIF CERESER MACA VERDE 275ML S/ALC 4X6", 40),
    prod("3535", "BEB GASEIF CERESER MACA ZERO 275ML S/ALC 4X6", 54),
  ];
  assert.deepEqual(casou([
    { descricao: "BEB.GAS.CERES.M.VD.S/A.6X275ML", quantidade: 160 },
    { descricao: "BEB.GAS.CERES.MACA S/A.6X275ML", quantidade: 216 },
  ], produtos), ["3536", "3535"]);
});

test("outros clientes: Mamypoko, Bummis, Triangulo, Hiper", () => {
  assert.deepEqual(casou([
    { descricao: "FD MAMYPOKO CALCA  SUPSECGIGA XG/52", quantidade: 2 },
    { descricao: "FD MAMYPOKO CALCA DIA/N MEGA XXG/22", quantidade: 1 },
  ], [prod("8010037", "MPOKO FRALDA CALCA GG  XG52X2", 2), prod("8010010", "FRALDA CALCA DIA&amp;NOITE - XXG22 X 4P", 1)]),
  ["8010037", "8010010"]);

  assert.deepEqual(casou([{ descricao: "FRD BUMMIS PANTS MEGA XXG 22UN", quantidade: 16 }], [
    prod("B0206013", "FRALDA BP BUMMIS PANTS EG 26X06 B2", 11),
    prod("B0206014", "FRALDA BP BUMMIS PANTS XXG 22X06 B2", 17),
    prod("B0106433", "FRALDA BD CAPRICHO BABY XG 14X12 B1", 1),
  ]), ["B0206014"]);

  assert.deepEqual(casou([
    { descricao: "BASE CULINARIA TRIANGULO TP", quantidade: 30 },
    { descricao: "DOCE PASTOSO C/LEIT.CHOC.TRIANGULO", quantidade: 20 },
  ], [prod("16950", "PA BASE CULINARIA 12X1KG", 30), prod("471", "PA DOCE PASTOSO COM LEITE BALDE 10KGS", 20)]),
  ["16950", "471"]);

  assert.deepEqual(casou([{ descricao: "FRALDA BABYSEC PANTS HIPER XXXG 32UN", quantidade: 108 }], [
    prod("209795", "FRALDA BABYSEC PRM SHRT HIP M 2X60", 6),
    prod("209933", "FRALDA BBS PRM SHRT HIP XXXG 2X32 IMP", 14),
  ]), ["209933"]);
});

test("empate nao sugere: dois produtos igualmente parecidos", () => {
  const r = sugerirVinculos([{ descricao: "MAMYPOKO TOA UME 200UN", quantidade: 6 }], [
    prod("a", "MPOKO TOALHA UMEDECIDA 200UN", 10),
    prod("b", "MPOKO TOALHA UMEDECIDA 200UN", 8),
  ]);
  assert.equal(r[0].produtoId, null);
  assert.equal(r[0].empate, true);
});

test("nada parecido: sem sugestao", () => {
  const r = sugerirVinculos([{ descricao: "SABAO EM PO 1KG", quantidade: 3 }], [prod("a", "FRALDA BABYSEC AQUA M E G 4X8", 120), prod("b", "FRALDA X XG 6X20", 2)]);
  assert.equal(r[0].produtoId, null);
  assert.equal(r[0].empate, false);
});
