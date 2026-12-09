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
  saida: { codigo: string; transportadora: string; motorista: string; placa: string; userId: string },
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
