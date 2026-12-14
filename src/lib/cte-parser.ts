import { XMLParser } from "fast-xml-parser";

export interface CTeData {
  chaveCte: string;
  numero: string;
  serie: string;
  dataEmissao: Date | null;
  valorReceber: number;
  valorPedagio: number;
  emitenteCnpj: string;
  emitenteNome: string;
  tomadorCnpj: string;
  tomadorNome: string;
  chavesNFe: string[];
  // Usados no CIOT
  municipioInicio: MunicipioCTe;
  municipioFim: MunicipioCTe;
  valorCarga: number;
  pesoKg: number;
  produtoPredominante: string;
  destinatarioNome: string;
  rntrc: string;
}

export interface MunicipioCTe {
  ibge: string;
  nome: string;
  uf: string;
}

const lista = <T,>(v: T | T[] | undefined | null): T[] => (v == null ? [] : Array.isArray(v) ? v : [v]);

/**
 * Peso em kg a partir de infCarga.infQ. Prefere a medida "PESO BRUTO" em kg
 * (cUnid 01); aceita tonelada (cUnid 02) convertendo. Sem peso, 0.
 */
export function pesoDaCarga(infQ: any): number {
  const medidas = lista<any>(infQ)
    .map((q) => ({ unid: String(q.cUnid ?? ""), tipo: String(q.tpMed ?? "").toUpperCase(), qtd: parseFloat(String(q.qCarga ?? "0")) || 0 }))
    .filter((q) => q.unid === "01" || q.unid === "02")
    .map((q) => ({ ...q, kg: q.unid === "02" ? q.qtd * 1000 : q.qtd }));
  const bruto = medidas.find((q) => q.tipo.includes("BRUT"));
  return (bruto || medidas[0])?.kg || 0;
}

export function parseCTeXML(xmlContent: string): CTeData {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    parseAttributeValue: false,
    numberParseOptions: { hex: false, leadingZeros: false, skipLike: /.*/ },
  });

  const parsed = parser.parse(xmlContent);

  const cte = parsed?.cteProc?.CTe || parsed?.CTe;
  if (!cte) throw new Error("XML inválido: estrutura CTe não encontrada");

  const infCte = cte.infCte;
  if (!infCte) throw new Error("XML inválido: infCte não encontrado");

  // Chave do CT-e
  const chaveCte =
    (infCte["@_Id"] as string)?.replace("CTe", "") ||
    parsed?.cteProc?.protCTe?.infProt?.chCTe?.toString() ||
    "";

  if (!chaveCte || chaveCte.length !== 44) {
    throw new Error(`Chave de acesso inválida: ${chaveCte}`);
  }

  const ide = infCte.ide || {};
  const emit = infCte.emit || {};
  const rem = infCte.rem || {};
  const dest = infCte.dest || {};
  const vPrest = infCte.vPrest || {};

  // Valor da Prestação (Frete total)
  const valorReceber = parseFloat(String(vPrest.vTPrest || "0")) || 0;
  
  // Encontrar valor de Pedágio (Se existir nos componentes)
  let valorPedagio = 0;
  if (vPrest.Comp) {
    const comps = Array.isArray(vPrest.Comp) ? vPrest.Comp : [vPrest.Comp];
    const pedagioComp = comps.find((c: any) => String(c.xNome).toLowerCase().includes("pedagio"));
    if (pedagioComp) {
      valorPedagio = parseFloat(String(pedagioComp.vComp || "0")) || 0;
    }
  }

  // Identificar o Tomador (Quem paga o frete)
  const tomaIndicador = infCte.toma3?.toma || infCte.toma4?.toma;
  let tomadorCnpj = "";
  let tomadorNome = "";

  // 0-Remetente, 1-Expedidor, 2-Recebedor, 3-Destinatário, 4-Outros
  if (tomaIndicador === 0 || tomaIndicador === "0") {
    tomadorCnpj = rem.CNPJ || rem.CPF || "";
    tomadorNome = rem.xNome || "";
  } else if (tomaIndicador === 3 || tomaIndicador === "3") {
    tomadorCnpj = dest.CNPJ || dest.CPF || "";
    tomadorNome = dest.xNome || "";
  } else if (infCte.toma4 && infCte.toma4.CNPJ) {
    tomadorCnpj = infCte.toma4.CNPJ || infCte.toma4.CPF || "";
    tomadorNome = infCte.toma4.xNome || "TOMADOR OUTROS";
  } else {
    // Fallback: assume Destinatário
    tomadorCnpj = dest.CNPJ || dest.CPF || "";
    tomadorNome = dest.xNome || "";
  }

  tomadorCnpj = String(tomadorCnpj).replace(/\D/g, "");

  // Extrair as Chaves de NFe vinculadas
  const infDoc = infCte.infCTeNorm?.infDoc;
  let chavesNFe: string[] = [];

  if (infDoc && infDoc.infNFe) {
    const nfes = Array.isArray(infDoc.infNFe) ? infDoc.infNFe : [infDoc.infNFe];
    chavesNFe = nfes.map((n: any) => String(n.chave)).filter(Boolean);
  }

  const infCarga = infCte.infCTeNorm?.infCarga || {};
  const municipio = (cod: unknown, nome: unknown, uf: unknown): MunicipioCTe => ({
    ibge: String(cod ?? ""),
    nome: String(nome ?? ""),
    uf: String(uf ?? ""),
  });

  return {
    chaveCte,
    numero: String(ide.nCT || ""),
    serie: String(ide.serie || "1"),
    dataEmissao: ide.dhEmi ? new Date(ide.dhEmi) : null,
    valorReceber,
    valorPedagio,
    emitenteCnpj: String(emit.CNPJ || emit.CPF || "").replace(/\D/g, ""),
    emitenteNome: String(emit.xNome || ""),
    tomadorCnpj,
    tomadorNome,
    chavesNFe,
    municipioInicio: municipio(ide.cMunIni, ide.xMunIni, ide.UFIni),
    municipioFim: municipio(ide.cMunFim, ide.xMunFim, ide.UFFim),
    valorCarga: parseFloat(String(infCarga.vCarga ?? "0")) || 0,
    pesoKg: pesoDaCarga(infCarga.infQ),
    produtoPredominante: String(infCarga.proPred ?? ""),
    destinatarioNome: String(dest.xNome ?? ""),
    rntrc: String(infCte.infCTeNorm?.infModal?.rodo?.RNTRC ?? ""),
  };
}
