import { baixarOcorrenciasAbertas, resolucaoAutomatica } from "@/lib/ocorrencia-baixa";
import { registrarStatus } from "@/lib/status-historico";
import { escolherEmbarcador, type NotaEmbarcador } from "@/lib/financeiro/embarcador";

type Saida = { codigo: string; transportadora: string; motorista: string; placa: string; userId: string };

/**
 * Registro (avaria) cujas NFDs sairam todas pela Declaracao de Saida e dado
 * como resolvido: a pendencia dele era justamente a mercadoria devolvida, e ela
 * foi embora com quem assinou a declaracao. Registro com alguma NFD ainda
 * PENDENTE continua aberto.
 *
 * Roda dentro da transacao da emissao: devolve os codigos resolvidos.
 */
export async function resolverRegistrosDasNfds(
  tx: any,
  notaDevolucaoIds: string[],
  saida: Saida,
): Promise<string[]> {
  if (!notaDevolucaoIds.length) return [];

  const registros = await tx.avaria.findMany({
    where: {
      devolucoes: { some: { id: { in: notaDevolucaoIds } } },
      status: { notIn: ["RESOLVIDA", "DESCARTADA"] },
    },
    select: { id: true, codigo: true, resolucao: true, devolucoes: { select: { status: true } } },
  });

  const texto = `Saída pela ${saida.codigo} — Transp: ${saida.transportadora} · Mot: ${saida.motorista} · Placa: ${saida.placa}`;
  const resolvidos: string[] = [];
  for (const r of registros) {
    if (r.devolucoes.some((d: { status: string }) => d.status === "PENDENTE")) continue;
    await tx.avaria.update({
      where: { id: r.id },
      data: {
        status: "RESOLVIDA",
        resolucao: r.resolucao ? `${r.resolucao}\n${texto}` : texto,
        resolvidoPorId: saida.userId,
        dataResolucao: new Date(),
      },
    });
    resolvidos.push(r.codigo);
  }
  return resolvidos;
}

/**
 * Referencia impressa de uma linha de ocorrencia: todas as NFs da entrega
 * ("NF 1674301, NF 1674302"). O codigo da entrega pode citar so a primeira NF
 * e esconder as outras que voltam junto. Sem NF, cai no codigo.
 */
export function referenciaDaEntrega(e: { codigo?: string | null; notas?: { numero: string }[] } | null | undefined): string {
  const nfs = Array.from(new Set((e?.notas || []).map((n) => n.numero).filter(Boolean))).sort();
  if (nfs.length) return nfs.map((n) => `NF ${n}`).join(", ");
  return e?.codigo || "—";
}

/** Primeira linha da resolucao, igual a do "Resolver → Devolvido à Fábrica" da entrega. */
export function textoDevolvidoFabrica(em: Date, s: Pick<Saida, "transportadora" | "motorista" | "placa">): string {
  const data = em.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  return `Devolvido à Fábrica em ${data} — Transp: ${s.transportadora} · Mot: ${s.motorista} · Placa: ${s.placa}`;
}

/**
 * Ocorrencia que entra na Declaracao de Saida foi embora com quem assinou:
 * fica solucionada e a entrega dela e finalizada como "Devolvido à Fábrica",
 * do mesmo jeito que o botao Resolver faz (quem retirou, data da devolucao,
 * data de entrega e armazenagem ate o dia da saida). Entrega que nao esta em
 * OCORRENCIA nao muda de status; so a ocorrencia e baixada.
 *
 * Roda dentro da transacao da emissao.
 */
export async function devolverOcorrenciasAFabrica(
  tx: any,
  ocorrenciaIds: string[],
  saida: Saida,
  em: Date = new Date(),
): Promise<void> {
  if (!ocorrenciaIds.length) return;

  const ocorrencias: { id: string; descricao: string; entregaId: string }[] = await tx.ocorrencia.findMany({
    where: { id: { in: ocorrenciaIds }, resolvida: false },
    select: { id: true, descricao: true, entregaId: true },
  });
  const auto = textoDevolvidoFabrica(em, saida);
  for (const o of ocorrencias) {
    await tx.ocorrencia.update({
      where: { id: o.id },
      data: { resolvida: true, resolvidaEm: em, resolucao: `${auto}\n${o.descricao} · ${saida.codigo}` },
    });
  }

  for (const entregaId of Array.from(new Set(ocorrencias.map((o) => o.entregaId)))) {
    const e = await tx.entrega.findUnique({
      where: { id: entregaId },
      select: {
        status: true,
        notas: { select: { emitenteCnpj: true, emitenteRazao: true, valorNota: true } },
        dataChegada: true,
        dataEntrega: true,
        quantidadePaletes: true,
      },
    });
    if (!e || e.status !== "OCORRENCIA") continue;

    // Finalizar fecha o que ainda estiver aberto, como o PUT da entrega faz.
    await baixarOcorrenciasAbertas(tx, { id: entregaId }, resolucaoAutomatica(e.status, "FINALIZADO")!);
    const dataEntrega: Date = e.dataEntrega ?? em;
    await tx.entrega.update({
      where: { id: entregaId },
      data: {
        status: "FINALIZADO",
        dataDevolucaoFabrica: em,
        transportadoraDevolucao: saida.transportadora,
        motoristaDevolucao: saida.motorista,
        placaDevolucao: saida.placa,
        dataEntrega,
        ...(await armazenagemAte(tx, e, dataEntrega)),
      },
    });
    await registrarStatus(tx, { entregaId, de: e.status, para: "FINALIZADO" }, "EQUIPE", saida.userId);
  }
}

// Mesma conta do PUT /api/entregas/[id]: dias da chegada ate a entrega e,
// havendo paletes e tabela do cliente, o valor alem dos dias livres.
async function armazenagemAte(
  tx: any,
  e: { notas: NotaEmbarcador[]; dataChegada: Date | null; quantidadePaletes: number | null },
  ate: Date,
): Promise<{ diasArmazenagem?: number; valorArmazenagem?: number }> {
  if (!e.dataChegada) return {};
  const dias = Math.max(0, Math.floor((ate.getTime() - new Date(e.dataChegada).getTime()) / (1000 * 60 * 60 * 24)));
  const paletes = e.quantidadePaletes ?? 0;
  if (paletes > 0) {
    // Tabela de armazenagem e do embarcador (emitente da NF), nao do destinatario
    const embarcador = escolherEmbarcador(e.notas);
    const tabela = embarcador
      ? await tx.tabelaArmazenagem.findUnique({ where: { cnpjCliente: embarcador.cnpj } })
      : null;
    if (tabela) {
      return { diasArmazenagem: dias, valorArmazenagem: Math.max(0, dias - tabela.diasFree) * paletes * tabela.valorPaleteDia };
    }
  }
  return { diasArmazenagem: dias };
}
