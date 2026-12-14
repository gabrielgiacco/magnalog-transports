/**
 * Operacao de CIOT montada a partir dos CT-es da viagem. Puro — usado pela
 * aba CIOT (client) e pela API. Na Fase 2 a mesma estrutura alimenta a e-Frete.
 *
 * CT-e fracionado: varios CT-es por caminhao. Eles viram "viagens" agrupadas
 * por par origem -> destino (como a PEF declara), somando peso e valor.
 */
import type { CTeData, MunicipioCTe } from "@/lib/cte-parser";

export interface CteCiot {
  chave: string;
  numero: string;
  emitenteCnpj: string;
  emitenteNome: string;
  dataEmissao: string | null;
  valorFrete: number;
  valorCarga: number;
  pesoKg: number;
  origem: MunicipioCTe;
  destino: MunicipioCTe;
  destinatarioNome: string;
}

export interface ViagemCiot {
  origem: MunicipioCTe;
  destino: MunicipioCTe;
  chaves: string[];
  pesoKg: number;
  valorCarga: number;
}

export interface Consolidado {
  ctes: CteCiot[];
  viagens: ViagemCiot[];
  pesoKg: number;
  valorCarga: number;
  valorFreteCtes: number;
  emitentes: string[];
  duplicadas: string[];
}

export interface DadosContratacao {
  contratadoDoc: string;
  contratadoNome: string;
  rntrc: string;
  motoristaNome: string;
  motoristaCpf: string;
  placaTracao: string;
  placasReboque: string[];
  valorFrete: number;
  valorPedagio: number;
  adiantamento: number;
}

export function cteParaCiot(p: CTeData): CteCiot {
  return {
    chave: p.chaveCte,
    numero: p.numero,
    emitenteCnpj: p.emitenteCnpj,
    emitenteNome: p.emitenteNome,
    dataEmissao: p.dataEmissao ? p.dataEmissao.toISOString() : null,
    valorFrete: p.valorReceber,
    valorCarga: p.valorCarga,
    pesoKg: p.pesoKg,
    origem: p.municipioInicio,
    destino: p.municipioFim,
    destinatarioNome: p.destinatarioNome,
  };
}

/** Numero do CIOT: 12 digitos, as vezes seguido do codigo verificador (4). */
export function numeroCiotValido(n: string): string | null {
  const d = String(n || "").replace(/\D/g, "");
  return d.length === 12 || d.length === 16 ? d : null;
}

const soDigitos = (s: string | null | undefined) => String(s || "").replace(/\D/g, "");
const arred = (n: number, casas: number) => Math.round(n * 10 ** casas) / 10 ** casas;

export function consolidarCtes(entrada: CteCiot[]): Consolidado {
  const vistas = new Set<string>();
  const duplicadas: string[] = [];
  const ctes: CteCiot[] = [];
  for (const c of entrada) {
    if (vistas.has(c.chave)) { duplicadas.push(c.numero || c.chave); continue; }
    vistas.add(c.chave);
    ctes.push(c);
  }

  const porPar = new Map<string, ViagemCiot>();
  for (const c of ctes) {
    const chave = `${c.origem.ibge}>${c.destino.ibge}`;
    const v = porPar.get(chave) || { origem: c.origem, destino: c.destino, chaves: [], pesoKg: 0, valorCarga: 0 };
    v.chaves.push(c.chave);
    v.pesoKg = arred(v.pesoKg + c.pesoKg, 3);
    v.valorCarga = arred(v.valorCarga + c.valorCarga, 2);
    porPar.set(chave, v);
  }

  return {
    ctes,
    viagens: Array.from(porPar.values()),
    pesoKg: arred(ctes.reduce((s, c) => s + c.pesoKg, 0), 3),
    valorCarga: arred(ctes.reduce((s, c) => s + c.valorCarga, 0), 2),
    valorFreteCtes: arred(ctes.reduce((s, c) => s + c.valorFrete, 0), 2),
    emitentes: Array.from(new Set(ctes.map((c) => soDigitos(c.emitenteCnpj)).filter(Boolean))),
    duplicadas,
  };
}

/** O que impede emitir (pendencias) e o que so merece atencao (avisos). */
export function checklistCiot(c: Consolidado, d: DadosContratacao): { pendencias: string[]; avisos: string[] } {
  const pendencias: string[] = [];
  const avisos: string[] = [];
  const doc = soDigitos(d.contratadoDoc);
  const rntrc = soDigitos(d.rntrc);

  if (c.ctes.length === 0) pendencias.push("Suba pelo menos 1 CT-e");
  if (c.emitentes.length > 1) pendencias.push("Os CT-es são de emitentes diferentes — um CIOT é de um contratante só");
  if (doc.length !== 11 && doc.length !== 14) pendencias.push("CPF ou CNPJ do contratado (quem recebe o frete)");
  if (rntrc.length < 8 || rntrc.length > 9) pendencias.push("RNTRC do contratado (8 ou 9 dígitos)");
  if (soDigitos(d.motoristaCpf).length !== 11) pendencias.push("CPF do motorista");
  if (!/^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(d.placaTracao.toUpperCase().replace(/[^A-Z0-9]/g, ""))) pendencias.push("Placa do cavalo/caminhão");
  if (!(d.valorFrete > 0)) pendencias.push("Valor do frete pago ao contratado");
  if (d.adiantamento < 0 || d.adiantamento > d.valorFrete) pendencias.push("Adiantamento não pode passar do valor do frete");
  if (c.ctes.some((x) => !x.origem.ibge || !x.destino.ibge)) pendencias.push("Há CT-e sem município de início ou fim");

  if (c.duplicadas.length) avisos.push(`CT-e repetido ignorado: ${c.duplicadas.join(", ")}`);
  if (c.ctes.some((x) => !(x.pesoKg > 0))) avisos.push("Há CT-e sem peso em kg");
  if (d.valorFrete > 0 && c.valorFreteCtes > 0 && d.valorFrete > c.valorFreteCtes) {
    avisos.push("Frete do contratado maior que a soma do frete dos CT-es");
  }
  return { pendencias, avisos };
}

const moeda = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const kg = (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 3 })} kg`;
const lugar = (m: MunicipioCTe) => `${m.nome || "?"}/${m.uf || "?"} (${m.ibge || "sem IBGE"})`;

/** Resumo para digitar na e-Frete enquanto a integracao nao existe. */
export function textoParaCopiar(c: Consolidado, d: DadosContratacao): string {
  const linhas = [
    `CONTRATADO: ${d.contratadoNome || "—"} · ${d.contratadoDoc || "—"} · RNTRC ${d.rntrc || "—"}`,
    `MOTORISTA: ${d.motoristaNome || "—"} · CPF ${d.motoristaCpf || "—"}`,
    `PLACAS: ${[d.placaTracao, ...d.placasReboque].filter(Boolean).join(" / ") || "—"}`,
    `FRETE: ${moeda(d.valorFrete)} · ADIANTAMENTO: ${moeda(d.adiantamento)} · SALDO: ${moeda(d.valorFrete - d.adiantamento)} · PEDÁGIO: ${moeda(d.valorPedagio)}`,
    `CARGA: ${kg(c.pesoKg)} · ${moeda(c.valorCarga)} · ${c.ctes.length} CT-e(s)`,
    "",
  ];
  c.viagens.forEach((v, i) => {
    linhas.push(`VIAGEM ${i + 1}: ${lugar(v.origem)} → ${lugar(v.destino)} · ${kg(v.pesoKg)} · ${moeda(v.valorCarga)}`);
    for (const chave of v.chaves) {
      const cte = c.ctes.find((x) => x.chave === chave);
      linhas.push(`  CT-e ${cte?.numero || ""} · ${chave}`);
    }
  });
  return linhas.join("\n");
}
