import { STATUS_LABELS, formatDate } from "@/lib/utils";

/**
 * Posicao de Notas: texto pronto para responder no WhatsApp o embarcador que
 * pergunta de varias NFs. Puro (sem Prisma), usado na tela e na rota.
 */

export type LinhaPosicao = {
  id: string; // entrega
  nfs: string[];
  fornecedores: string[];
  cliente: string; // destinatario
  volumes: number;
  peso: number;
  status: string;
  dataChegada: string | Date | null;
  dataAgendada: string | Date | null;
  dataEntrega: string | Date | null;
  dataDevolucaoFabrica: string | Date | null;
  temCanhoto: boolean;
};

export const MAX_NFS = 300;

/**
 * Numeros de NF de um texto colado do jeito que o cliente mandou. Aceita
 * qualquer separador, milhar com ponto (1.674.301) e chave de acesso; data
 * (08/12) nao conta como nota.
 */
export function extrairNumeros(texto: string): string[] {
  const limpo = texto
    .replace(/\b\d{44}\b/g, (chave) => ` ${chave.slice(25, 34)} `)
    .replace(/\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b/g, " ")
    .replace(/\b\d{1,3}(\.\d{3})+\b/g, (n) => n.replace(/\./g, ""));
  const numeros = (limpo.match(/\d+/g) || []).map((n) => n.replace(/^0+/, "")).filter((n) => n && n.length <= 9);
  return Array.from(new Set(numeros));
}

/** Status na lingua do cliente: devolvida a fabrica consta como FINALIZADO, mas nao foi entregue. */
export function situacao(l: LinhaPosicao): string {
  if (l.dataDevolucaoFabrica) return `Devolvido à fábrica em ${formatDate(l.dataDevolucaoFabrica)}`;
  if (l.status === "ENTREGUE" || l.status === "FINALIZADO") {
    const quando = l.dataEntrega ? `Entregue em ${formatDate(l.dataEntrega)}` : "Entregue";
    return l.temCanhoto ? `${quando} (canhoto já anexado)` : quando;
  }
  return STATUS_LABELS[l.status] ?? l.status;
}

/** Fornecedores diferentes na lista. Mais de um = risco de mandar a um a informacao do outro. */
export function fornecedoresDaLista(linhas: LinhaPosicao[]): string[] {
  return Array.from(new Set(linhas.reduce<string[]>((t, l) => t.concat(l.fornecedores), [])));
}

const numero = (n: number) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(n);

export function textoPosicao(linhas: LinhaPosicao[], posicoes: Record<string, string>, hoje: Date = new Date()): string {
  if (!linhas.length) return "";
  const fornecedores = fornecedoresDaLista(linhas);
  const unico = fornecedores.length === 1 && linhas.every((l) => l.fornecedores.length > 0);
  const data = hoje.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

  const blocos = linhas.map((l) => {
    const carga = [
      l.volumes > 0 && `${numero(l.volumes)} volume${l.volumes === 1 ? "" : "s"}`,
      l.peso > 0 && `${numero(l.peso)} kg`,
    ].filter(Boolean).join(" | ");
    const datas = [
      l.dataChegada && `Chegada: ${formatDate(l.dataChegada)}`,
      l.dataAgendada && `Agendado: ${formatDate(l.dataAgendada)}`,
    ].filter(Boolean).join(" | ");
    // Asterisco e quebra de linha desmontam o negrito do WhatsApp.
    const posicao = (posicoes[l.id] || "").replace(/\*/g, "").replace(/\s+/g, " ").trim();
    return [
      `*NF ${l.nfs.join(", ")}*`,
      !unico && l.fornecedores.length > 0 && `Fornecedor: ${l.fornecedores.join(", ")}`,
      `Cliente: ${l.cliente}`,
      carga,
      datas,
      `Status: ${situacao(l)}`,
      posicao && `Posição: *${posicao}*`,
    ].filter(Boolean).join("\n");
  });

  const topo = [`*POSIÇÃO DE NOTAS - ${data}*`, unico && `Fornecedor: ${fornecedores[0]}`].filter(Boolean).join("\n");
  return [topo].concat(blocos).join("\n\n");
}
