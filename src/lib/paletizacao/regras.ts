// Regra do cliente (destinatario) sobre a norma base do produto e a ordem de
// prioridade da norma final: confirmada > calculada pela altura > base com
// ajuste > pendente. Nunca inventa numero.

export type NumerosNorma = { lastro: number; camadas: number; total: number };
export type TipoRegra = "NENHUMA" | "ALTURA_MENOS_N" | "ALTURA_MAX_CM";
export type Regra = { tipo: TipoRegra; n?: number | null; alturaMaxCm?: number | null };
export type RegraCadastrada = Regra & { clienteCnpjRaiz: string; fornecedorCnpj: string };

export type EntradaResolver = {
  base: NumerosNorma | null;
  regra: Regra | null;
  existente: (NumerosNorma & { origem: string }) | null;
  alturaEmpilhadaCm: number | null;
  alturaPaleteVazioCm: number;
};

export type NormaResolvida =
  | (NumerosNorma & { status: "OK"; fonte: "CONFIRMADA" | "CALCULADA" | "BASE"; motivo: null })
  | { status: "PENDENTE_CONFIRMACAO" | "SEM_NORMA"; fonte: null; motivo: string };

const soDigitos = (v: string | null | undefined) => String(v ?? "").replace(/\D/g, "");

export function raizCnpj(cnpj: string | null | undefined): string {
  return soDigitos(cnpj).slice(0, 8);
}

/** Regra do fornecedor especifico vence a regra geral ("") do mesmo cliente. */
export function escolherRegra(regras: RegraCadastrada[], clienteCnpj: string, fornecedorCnpj: string): Regra | null {
  const raiz = raizCnpj(clienteCnpj);
  const fornecedor = soDigitos(fornecedorCnpj);
  const doCliente = regras.filter((r) => r.clienteCnpjRaiz === raiz);
  return doCliente.find((r) => r.fornecedorCnpj === fornecedor) ?? doCliente.find((r) => r.fornecedorCnpj === "") ?? null;
}

/** Quantas camadas cabem ate o limite. O epsilon evita 4,9999 virar 4. */
export function camadasPorAltura(alturaMaxCm: number, alturaPaleteVazioCm: number, alturaEmpilhadaCm: number): number {
  return Math.floor((alturaMaxCm - alturaPaleteVazioCm) / alturaEmpilhadaCm + 1e-9);
}

const ok = (fonte: "CONFIRMADA" | "CALCULADA" | "BASE", lastro: number, camadas: number): NormaResolvida =>
  ({ status: "OK", fonte, lastro, camadas, total: lastro * camadas, motivo: null });

export function resolverNorma(e: EntradaResolver): NormaResolvida {
  if (e.existente?.origem === "CONFIRMADA") {
    const { lastro, camadas, total } = e.existente;
    return { status: "OK", fonte: "CONFIRMADA", lastro, camadas, total, motivo: null };
  }

  const regra: Regra = e.regra ?? { tipo: "NENHUMA" };

  if (regra.tipo === "ALTURA_MAX_CM") {
    const pendente = (motivo: string): NormaResolvida => ({ status: "PENDENTE_CONFIRMACAO", fonte: null, motivo });
    if (!regra.alturaMaxCm) return pendente("regra de altura sem limite cadastrado");
    if (!e.alturaEmpilhadaCm) return pendente("falta a altura da caixa empilhada: o conferente confirma na descarga");
    if (!e.base) return pendente("sem lastro da planilha: o conferente confirma na descarga");
    const max = camadasPorAltura(regra.alturaMaxCm, e.alturaPaleteVazioCm, e.alturaEmpilhadaCm);
    if (max < 1) return pendente("caixa mais alta que o limite do cliente");
    return ok("CALCULADA", e.base.lastro, Math.min(e.base.camadas, max));
  }

  if (!e.base) return { status: "SEM_NORMA", fonte: null, motivo: "sem norma na planilha" };

  if (regra.tipo === "ALTURA_MENOS_N") {
    const camadas = e.base.camadas - (regra.n ?? 0);
    if (camadas < 1) return { status: "SEM_NORMA", fonte: null, motivo: "a regra do cliente deixaria o palete sem camadas" };
    return ok("BASE", e.base.lastro, camadas);
  }

  return { status: "OK", fonte: "BASE", ...e.base, motivo: null };
}
