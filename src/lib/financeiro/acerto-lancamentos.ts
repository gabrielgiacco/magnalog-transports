import { prisma } from "@/lib/prisma";
import { planoLancamentoAcerto } from "@/lib/financeiro/acerto-motorista";

// Espelha os componentes do acerto de motorista em LancamentoFinanceiro (categoria
// "Frota / Terceiros"). Cada componente tem um lancamento automatico, achado por
// descricao (prefixo fixo) + entrega ou rota. Valor zerado remove o lancamento;
// com transacao bancaria ligada, ele e cancelado em vez de apagado.

export type ComponenteAcerto = {
  descricao: string; // prefixo fixo, ex.: "Acerto Motorista -"
  valor: number;
  dataPagamento: Date | null;
  subcategoria: string;
  sufixo: string; // ex.: codigo da entrega
};

export async function sincronizarLancamentosAcerto(opts: {
  alvo: { entregaId: string } | { rotaId: string };
  favorecido: string;
  dataBase: Date; // vencimento quando o componente nao tem data
  componentes: ComponenteAcerto[];
}) {
  const catFrota = await prisma.categoriaFinanceira.findFirst({
    where: { nome: "Frota / Terceiros" },
    include: { subcategorias: true },
  });
  if (!catFrota) return;

  const agora = new Date();
  for (const c of opts.componentes) {
    const existing = await prisma.lancamentoFinanceiro.findFirst({
      where: { descricao: { startsWith: c.descricao }, ...opts.alvo },
      include: { _count: { select: { transacoes: true } } },
    });

    const plano = planoLancamentoAcerto(c.valor, c.dataPagamento, agora);

    if (plano.acao === "REMOVER") {
      if (!existing || existing.status === "CANCELADO") continue;
      if (existing.status === "PENDENTE" && existing._count.transacoes === 0) {
        await prisma.lancamentoFinanceiro.delete({ where: { id: existing.id } });
      } else {
        await prisma.lancamentoFinanceiro.update({ where: { id: existing.id }, data: { status: "CANCELADO" } });
      }
      continue;
    }

    const data = {
      descricao: `${c.descricao} ${c.sufixo}`,
      tipo: "DESPESA" as const,
      valor: c.valor,
      dataVencimento: plano.dataVencimento ?? opts.dataBase,
      dataPagamento: plano.dataPagamento,
      status: plano.status,
      categoriaId: catFrota.id,
      subcategoriaId: catFrota.subcategorias.find(s => s.nome === c.subcategoria)?.id || null,
      favorecido: opts.favorecido,
      ...opts.alvo,
    };

    if (existing) {
      await prisma.lancamentoFinanceiro.update({ where: { id: existing.id }, data });
    } else {
      await prisma.lancamentoFinanceiro.create({ data: { ...data, origem: "ACERTO_MOTORISTA" } });
    }
  }
}
