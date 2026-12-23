import { NextRequest, NextResponse } from "next/server";
import { requireApi } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { inicioAmanhaSP, inicioDiaSP } from "@/lib/financeiro/datas";

export const dynamic = "force-dynamic";

const DIA_MS = 24 * 60 * 60 * 1000;

async function requireFinanceiro() {
  const auth = await requireApi();
  if (!auth.ok) return { error: "Não autorizado", status: 401 };
  const session = auth.session;
  const role = (session.user as any).role;
  if (!["ADMIN", "FINANCEIRO"].includes(role)) return { error: "Acesso negado", status: 403 };
  return { session };
}

interface Movimento {
  dia: string;
  item: { id: string; tipo: string; descricao: string; valor: number; parte: string | null; fluxo: "entrada" | "saida"; vencido: boolean };
}

export async function GET(req: NextRequest) {
  const auth = await requireFinanceiro();
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { searchParams } = new URL(req.url);
  const ate = Math.min(180, Math.max(7, parseInt(searchParams.get("ate") || "90")));

  // "Hoje" = dia civil de São Paulo, codificado como meia-noite UTC (ver lib/financeiro/datas).
  const hoje = inicioDiaSP();
  const hojeStr = hoje.toISOString().slice(0, 10);
  const amanha = inicioAmanhaSP();
  const fim = new Date(hoje.getTime() + (ate + 1) * DIA_MS - 1);

  // Saldo inicial: soma de tudo PAGO até o fim de hoje (inclui pagamentos de hoje)
  const [recPagas, despPagas] = await Promise.all([
    prisma.lancamentoFinanceiro.aggregate({
      where: { status: "PAGO", tipo: "RECEITA", dataPagamento: { lt: amanha } },
      _sum: { valor: true },
    }),
    prisma.lancamentoFinanceiro.aggregate({
      where: { status: "PAGO", tipo: "DESPESA", dataPagamento: { lt: amanha } },
      _sum: { valor: true },
    }),
  ]);
  const saldoInicial = (recPagas._sum.valor || 0) - (despPagas._sum.valor || 0);

  // Entradas e saídas em aberto com vencimento até o fim do período. Quem vence
  // antes de hoje também vem (vencido); ver a montagem dos movimentos abaixo.
  const [faturas, faturasArm, lancsRecPendentes, contas, lancsDespPendentes] = await Promise.all([
    prisma.fatura.findMany({
      where: { status: "ABERTA", dataVencimento: { lte: fim } },
      select: { id: true, numero: true, clienteNome: true, valorTotal: true, dataVencimento: true },
    }),
    prisma.faturaArmazenagem.findMany({
      where: { status: "ABERTA", dataVencimento: { lte: fim } },
      select: { id: true, numero: true, fornecedorNome: true, valorTotal: true, dataVencimento: true },
    }),
    prisma.lancamentoFinanceiro.findMany({
      where: { status: "PENDENTE", tipo: "RECEITA", dataVencimento: { lte: fim } },
      select: { id: true, descricao: true, valor: true, dataVencimento: true, favorecido: true },
    }),
    prisma.contaPagar.findMany({
      where: { status: "PENDENTE", dataVencimento: { lte: fim } },
      select: { id: true, descricao: true, valor: true, dataVencimento: true, favorecido: true, tipo: true },
    }),
    prisma.lancamentoFinanceiro.findMany({
      where: { status: "PENDENTE", tipo: "DESPESA", dataVencimento: { lte: fim } },
      select: { id: true, descricao: true, valor: true, dataVencimento: true, favorecido: true },
    }),
  ]);

  // Acertos com dataPagamentoSaldo futura (planejado para pagar). Mesma regra do
  // acerto: só entrega direta (rotaId null), principal e complementar, e rota não cancelada.
  // Entrega de rota fica de fora porque o saldo dela já vem da rota.
  const [entregasAcerto, entregasAcertoCompl, rotasAcerto] = await Promise.all([
    prisma.entrega.findMany({
      where: { rotaId: null, dataPagamentoSaldo: { gte: hoje, lte: fim }, saldoMotorista: { gt: 0 } },
      select: { id: true, codigo: true, saldoMotorista: true, dataPagamentoSaldo: true, motorista: { select: { nome: true } } },
    }),
    prisma.entrega.findMany({
      where: { rotaId: null, dataPagamentoSaldoCompl: { gte: hoje, lte: fim }, saldoMotoristaCompl: { gt: 0 } },
      select: { id: true, codigo: true, saldoMotoristaCompl: true, dataPagamentoSaldoCompl: true, motoristaCompl: { select: { nome: true } } },
    }),
    prisma.rota.findMany({
      where: { status: { notIn: ["CANCELADA"] }, dataPagamentoSaldo: { gte: hoje, lte: fim }, saldoMotorista: { gt: 0 } },
      select: { id: true, codigo: true, saldoMotorista: true, dataPagamentoSaldo: true, motorista: { select: { nome: true } } },
    }),
  ]);

  // Movimentos com o dia em que caem no fluxo. Vencido (vencimento antes de hoje,
  // ainda em aberto) cai em HOJE: o caixa ainda espera esse recebimento/pagamento.
  // Por isso o saldo projetado (saldoInicial + entradas - saidas, dia a dia) já os inclui.
  const movimentos: Movimento[] = [];
  const mov = (fluxo: "entrada" | "saida", venc: Date, base: Omit<Movimento["item"], "fluxo" | "vencido">) => {
    const vencido = venc < hoje;
    movimentos.push({
      dia: vencido ? hojeStr : venc.toISOString().slice(0, 10),
      item: { ...base, fluxo, vencido },
    });
  };
  for (const f of faturas) mov("entrada", f.dataVencimento, { id: f.id, tipo: "fatura", descricao: `Fatura ${f.numero}`, valor: f.valorTotal, parte: f.clienteNome });
  for (const f of faturasArm) mov("entrada", f.dataVencimento, { id: f.id, tipo: "fatura_arm", descricao: `Armazenagem ${f.numero}`, valor: f.valorTotal, parte: f.fornecedorNome });
  for (const l of lancsRecPendentes) mov("entrada", l.dataVencimento, { id: l.id, tipo: "lancamento", descricao: l.descricao, valor: l.valor, parte: l.favorecido });
  for (const c of contas) mov("saida", c.dataVencimento, { id: c.id, tipo: "conta_pagar", descricao: c.descricao, valor: c.valor, parte: c.favorecido });
  for (const l of lancsDespPendentes) mov("saida", l.dataVencimento, { id: l.id, tipo: "lancamento", descricao: l.descricao, valor: l.valor, parte: l.favorecido });

  // Acertos planejados: sempre a partir de hoje (não entram como vencidos)
  const diaDe = (d: Date) => d.toISOString().slice(0, 10);
  for (const e of entregasAcerto) {
    movimentos.push({ dia: diaDe(e.dataPagamentoSaldo!), item: { id: e.id, tipo: "acerto", descricao: `Acerto ${e.codigo}`, valor: e.saldoMotorista, parte: e.motorista?.nome ?? null, fluxo: "saida", vencido: false } });
  }
  for (const e of entregasAcertoCompl) {
    movimentos.push({ dia: diaDe(e.dataPagamentoSaldoCompl!), item: { id: `${e.id}-compl`, tipo: "acerto", descricao: `Acerto ${e.codigo} (compl.)`, valor: e.saldoMotoristaCompl, parte: e.motoristaCompl?.nome ?? null, fluxo: "saida", vencido: false } });
  }
  for (const r of rotasAcerto) {
    movimentos.push({ dia: diaDe(r.dataPagamentoSaldo!), item: { id: r.id, tipo: "acerto", descricao: `Acerto ${r.codigo}`, valor: r.saldoMotorista, parte: r.motorista?.nome ?? null, fluxo: "saida", vencido: false } });
  }

  // Constrói linha do tempo dia a dia
  const dias: { data: string; entradas: number; saidas: number; saldo: number; itens: any[] }[] = [];
  let saldoAcumulado = saldoInicial;

  for (let i = 0; i <= ate; i++) {
    const diaStr = new Date(hoje.getTime() + i * DIA_MS).toISOString().slice(0, 10);
    const doDia = movimentos.filter((m) => m.dia === diaStr).map((m) => m.item);
    const entradasDia = doDia.filter((x) => x.fluxo === "entrada");
    const saidasDia = doDia.filter((x) => x.fluxo === "saida");

    const entradas = entradasDia.reduce((s, x) => s + x.valor, 0);
    const saidas = saidasDia.reduce((s, x) => s + x.valor, 0);
    saldoAcumulado += entradas - saidas;

    dias.push({
      data: diaStr,
      entradas,
      saidas,
      saldo: saldoAcumulado,
      itens: [...entradasDia, ...saidasDia],
    });
  }

  // Vencidos: já incluídos no dia de hoje; aqui o total separado para a tela
  const vencidosEntradas = movimentos.filter((m) => m.item.vencido && m.item.fluxo === "entrada");
  const vencidosSaidas = movimentos.filter((m) => m.item.vencido && m.item.fluxo === "saida");
  const vencidos = {
    entradas: vencidosEntradas.reduce((s, m) => s + m.item.valor, 0),
    saidas: vencidosSaidas.reduce((s, m) => s + m.item.valor, 0),
    quantidade: vencidosEntradas.length + vencidosSaidas.length,
  };

  // KPIs
  const piorSaldo = dias.reduce((min, d) => (d.saldo < min.valor ? { valor: d.saldo, data: d.data } : min), { valor: Infinity, data: "" });
  const totalEntradas = dias.reduce((s, d) => s + d.entradas, 0);
  const totalSaidas = dias.reduce((s, d) => s + d.saidas, 0);
  const diasNegativos = dias.filter((d) => d.saldo < 0).length;

  return NextResponse.json({
    saldoInicial,
    saldoFinal: saldoAcumulado,
    totalEntradas,
    totalSaidas,
    piorSaldo: { valor: piorSaldo.valor === Infinity ? saldoInicial : piorSaldo.valor, data: piorSaldo.data },
    diasNegativos,
    vencidos,
    dias,
  });
}
