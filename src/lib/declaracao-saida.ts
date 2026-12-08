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
