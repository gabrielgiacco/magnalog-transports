/**
 * Campos da entrega que o portal do cliente mostra junto de cada NF (lista e
 * detalhe). Fonte unica para a lista e o quadro "Suas cargas hoje".
 */
export function selectEntregaPortal(cnpjs: string[]) {
  return {
    id: true,
    codigo: true,
    status: true,
    dataAgendada: true,
    dataChegada: true,
    dataEntrega: true,
    cidade: true,
    // So as NFs dos fornecedores autorizados ao cliente; a entrega pode ter NF de outro embarcador
    notas: { where: { emitenteCnpj: { in: cnpjs } }, select: { numero: true, cancelada: true } },
    motorista: { select: { nome: true } },
    ocorrencias: {
      select: { tipo: true, descricao: true, resolvida: true, createdAt: true },
      orderBy: { createdAt: "desc" as const },
    },
  };
}
