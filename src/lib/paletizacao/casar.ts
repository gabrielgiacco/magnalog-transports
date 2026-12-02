// Casa os produtos do fornecedor (codigo da NF) com as linhas da planilha de
// norma. Primeiro pelo codigo; quando o codigo da planilha e outro, pelo
// tamanho da fralda. O codigo gravado e sempre o da NF.

import { lerTamanho } from "./descricao";
import { NormaPlanilha, normaValida } from "./planilha";
import { NumerosNorma } from "./regras";

export type ProdutoParaCasar = { codigo: string; descricao: string };
export type Confianca = "ALTA" | "MEDIA" | "BAIXA";
export type Casamento = {
  codigo: string;
  descricao: string;
  fonte: "CODIGO" | "DESCRICAO" | null;
  confianca: Confianca;
  norma: NumerosNorma | null;
  linha: NormaPlanilha | null;
  candidatos: NormaPlanilha[];
  motivo: string | null;
};

export function normalizarCodigo(c: string | null | undefined): string {
  return String(c ?? "").trim().toUpperCase().replace(/^0+(?=.)/, "");
}

const chave = (n: NormaPlanilha) => `${n.lastro}x${n.camadas}=${n.total}`;

function agrupar(mapa: Map<string, NormaPlanilha[]>, k: string, n: NormaPlanilha) {
  const lista = mapa.get(k);
  if (lista) lista.push(n);
  else mapa.set(k, [n]);
}

function decidir(p: ProdutoParaCasar, candidatos: NormaPlanilha[], fonte: "CODIGO" | "DESCRICAO", seUnica: Confianca, rotulo: string): Casamento {
  const comum = { codigo: p.codigo, descricao: p.descricao, fonte, candidatos };
  const validas = candidatos.filter(normaValida);
  if (validas.length === 0) {
    return { ...comum, confianca: "BAIXA", norma: null, linha: candidatos[0] ?? null, motivo: `${rotulo}: a linha da planilha não fecha lastro × camadas = total` };
  }
  const distintas = new Set(validas.map(chave));
  if (distintas.size > 1) {
    return { ...comum, confianca: "BAIXA", norma: null, linha: null, motivo: `${rotulo}: ${distintas.size} normas diferentes na planilha` };
  }
  const v = validas[0];
  return { ...comum, confianca: seUnica, norma: { lastro: v.lastro!, camadas: v.camadas!, total: v.total! }, linha: v, motivo: null };
}

export function casarProdutos(produtos: ProdutoParaCasar[], normas: NormaPlanilha[]): Casamento[] {
  const porCodigo = new Map<string, NormaPlanilha[]>();
  const porTamanho = new Map<string, NormaPlanilha[]>();
  for (const n of normas) {
    if (n.codigo) agrupar(porCodigo, normalizarCodigo(n.codigo), n);
    if (n.tamanho) agrupar(porTamanho, n.tamanho, n);
  }

  return produtos.map((p) => {
    const peloCodigo = porCodigo.get(normalizarCodigo(p.codigo));
    if (peloCodigo) return decidir(p, peloCodigo, "CODIGO", "ALTA", "código igual");

    const lido = lerTamanho(p.descricao);
    const tamanho = lido?.tamanho ?? null;
    let peloTamanho = tamanho ? porTamanho.get(tamanho) : undefined;
    // Pacotes por caixa (o "X4" de "M34X4") desempatam quando os dois lados trazem.
    if (peloTamanho && lido?.pacotes) {
      const mesmaCaixa = peloTamanho.filter((n) => n.pacotes === lido.pacotes);
      if (mesmaCaixa.length) peloTamanho = mesmaCaixa;
    }
    if (peloTamanho) return decidir(p, peloTamanho, "DESCRICAO", "MEDIA", `tamanho ${tamanho}`);

    return {
      codigo: p.codigo, descricao: p.descricao, fonte: null, confianca: "BAIXA", norma: null, linha: null, candidatos: [],
      motivo: tamanho ? `nenhuma linha da planilha com tamanho ${tamanho}` : "sem código igual e sem tamanho na descrição",
    };
  });
}
