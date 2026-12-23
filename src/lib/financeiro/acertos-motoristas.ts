import { prisma } from "@/lib/prisma";
import { calcularSaldoMotorista } from "@/lib/saldo-motorista";
import { isPago } from "@/lib/financeiro/acerto-motorista";

// Lista de acertos de motoristas terceiros (entregas diretas + rotas), usada pela
// tela de acertos e pela exportacao CSV. Os filtros vem da tela: aba, cliente,
// pendente, dataInicio e dataFim.

export type FiltrosAcertos = {
  aba: string; // "acertos" ou "previsao"
  search: string | null;
  pendente: boolean;
  dataInicio: string | null;
  dataFim: string | null;
};

export async function listarAcertosMotoristas(filtros: FiltrosAcertos) {
  const { aba, search, pendente, dataInicio, dataFim } = filtros;

  // Filter for Direct Deliveries (no rota)
  const whereEntrega: any = {
    rotaId: null,
    status: { notIn: ["PROGRAMADO", "EM_SEPARACAO"] }
  };

  if (aba === "previsao") {
    whereEntrega.dataPagamentoSaldo = { not: null };
  } else if (pendente) {
    whereEntrega.saldoMotorista = { gt: 0 };
    whereEntrega.dataPagamentoSaldo = null;
  }

  if (dataInicio || dataFim) {
    const conditions: any[] = [];
    if (dataInicio) {
      const inicio = new Date(dataInicio);
      conditions.push({
        OR: [
          { dataAgendada: { gte: inicio } },
          { AND: [{ dataAgendada: null }, { dataEntrega: { gte: inicio } }] },
          { AND: [{ dataAgendada: null }, { dataEntrega: null }, { createdAt: { gte: inicio } }] }
        ]
      });
    }
    if (dataFim) {
      const fim = new Date(dataFim);
      fim.setHours(23, 59, 59, 999);
      conditions.push({
        OR: [
          { dataAgendada: { lte: fim } },
          { AND: [{ dataAgendada: null }, { dataEntrega: { lte: fim } }] },
          { AND: [{ dataAgendada: null }, { dataEntrega: null }, { createdAt: { lte: fim } }] }
        ]
      });
    }
    whereEntrega.AND = conditions;
  }
  if (search) {
    whereEntrega.OR = [
      { motorista: { nome: { contains: search, mode: "insensitive" } } },
      { motoristaCompl: { nome: { contains: search, mode: "insensitive" } } },
      { veiculo: { dono: { nome: { contains: search, mode: "insensitive" } } } },
      { veiculoCompl: { dono: { nome: { contains: search, mode: "insensitive" } } } },
      { notas: { some: { numero: { contains: search } } } }
    ];
  }

  // Filter for Routes
  const whereRota: any = {
    status: { notIn: ["CANCELADA"] }
  };

  if (aba === "previsao") {
    whereRota.dataPagamentoSaldo = { not: null };
  } else if (pendente) {
    whereRota.saldoMotorista = { gt: 0 };
    whereRota.dataPagamentoSaldo = null;
  }

  if (dataInicio || dataFim) {
    const conditions: any[] = [];
    if (dataInicio) {
      const inicio = new Date(dataInicio);
      // Rota.data e obrigatoria: o fallback para createdAt (data null) quebrava o Prisma
      conditions.push({ data: { gte: inicio } });
    }
    if (dataFim) {
      const fim = new Date(dataFim);
      fim.setHours(23, 59, 59, 999);
      conditions.push({ data: { lte: fim } });
    }
    whereRota.AND = conditions;
  }
  if (search) {
    whereRota.OR = [
      { motorista: { nome: { contains: search, mode: "insensitive" } } },
      { veiculo: { dono: { nome: { contains: search, mode: "insensitive" } } } },
      { entregas: { some: { notas: { some: { numero: { contains: search } } } } } }
    ];
  }

  const [entregasDiretas, rotas] = await Promise.all([
    prisma.entrega.findMany({
      where: whereEntrega,
      orderBy: { createdAt: "desc" },
      select: {
        id: true, codigo: true, razaoSocial: true, cidade: true, status: true,
        valorFrete: true,
        valorMotorista: true, valorSaida: true, valorDescarga: true, adiantamentoMotorista: true, dataAdiantamento: true,
        descontosMotorista: true, saldoMotorista: true, dataPagamentoSaldo: true, statusCanhoto: true,
        dataEntrega: true, dataAgendada: true,
        motoristaId: true, motorista: { select: { nome: true, tipo: true, valorDiaria: true } },
        veiculoId: true,
        veiculo: { select: { id: true, placa: true, dono: { select: { id: true, nome: true, telefone: true } } } },
        motoristaComplId: true,
        motoristaCompl: { select: { nome: true, tipo: true, valorDiaria: true } },
        veiculoComplId: true,
        veiculoCompl: { select: { id: true, placa: true, dono: { select: { id: true, nome: true, telefone: true } } } },
        valorMotoristaCompl: true,
        valorSaidaCompl: true,
        adiantamentoMotoristaCompl: true,
        descontosMotoristaCompl: true,
        saldoMotoristaCompl: true,
        dataAdiantamentoCompl: true,
        dataPagamentoSaldoCompl: true,
        statusCanhotoCompl: true,
        notas: { select: { numero: true } },
        _count: { select: { notas: true } },
        createdAt: true,
      },
    }),
    prisma.rota.findMany({
      where: whereRota,
      orderBy: { createdAt: "desc" },
      include: {
        motorista: { select: { nome: true, tipo: true, valorDiaria: true } },
        veiculo: { select: { id: true, placa: true, dono: { select: { id: true, nome: true, telefone: true } } } },
        entregas: {
          select: { id: true, codigo: true, razaoSocial: true, cidade: true, notas: { select: { numero: true } } }
        },
        _count: { select: { entregas: true } }
      }
    })
  ]);

  // Combine into a single list
  const viagensList: any[] = [];

  for (const e of entregasDiretas) {
    const donoVeiculo = (e as any).veiculo?.dono || null;
    viagensList.push({
      ...e,
      isRota: false,
      motoristaTipo: e.motorista?.tipo || null,
      motoristaValorDiaria: e.motorista?.valorDiaria || 0,
      donoVeiculo,
      favorecido: donoVeiculo?.nome || e.motorista?.nome || null,
      dataRef: e.dataAgendada || e.dataEntrega || e.createdAt,
    });

    if (e.motoristaComplId && e.motoristaCompl) {
      const donoVeiculoCompl = (e as any).veiculoCompl?.dono || null;
      viagensList.push({
        id: e.id,
        isComplementar: true,
        codigo: `${e.codigo} (COMPLEMENTAR)`,
        razaoSocial: `${e.razaoSocial} (Compl.)`,
        cidade: e.cidade,
        status: e.status,
        valorFrete: 0,
        valorMotorista: e.valorMotoristaCompl || 0,
        valorSaida: e.valorSaidaCompl || 0,
        valorDescarga: 0,
        adiantamentoMotorista: e.adiantamentoMotoristaCompl || 0,
        dataAdiantamento: e.dataAdiantamentoCompl,
        descontosMotorista: e.descontosMotoristaCompl || 0,
        saldoMotorista: e.saldoMotoristaCompl || 0,
        dataPagamentoSaldo: e.dataPagamentoSaldoCompl,
        statusCanhoto: e.statusCanhotoCompl,
        motoristaId: e.motoristaComplId,
        motorista: e.motoristaCompl,
        motoristaTipo: e.motoristaCompl?.tipo || null,
        motoristaValorDiaria: e.motoristaCompl?.valorDiaria || 0,
        donoVeiculo: donoVeiculoCompl,
        favorecido: donoVeiculoCompl?.nome || e.motoristaCompl?.nome || null,
        isRota: false,
        notas: e.notas,
        _count: e._count,
        dataEntrega: e.dataEntrega,
        dataRef: e.dataAgendada || e.dataEntrega || e.createdAt,
        createdAt: e.createdAt,
      });
    }
  }

  const viagens: any[] = [
    ...viagensList,
    ...rotas.map((r: any) => ({
      id: r.id,
      codigo: r.codigo,
      razaoSocial: `Rota Fracionada (${r._count.entregas} entregas)`,
      cidade: Array.from(new Set(r.entregas.map((e: any) => e.cidade).filter(Boolean))).join(", ") || "Múltiplos Destinos",
      status: r.status,
      valorMotorista: r.valorMotorista || 0,
      valorSaida: r.valorSaida || 0,
      valorDescarga: r.valorDescarga || 0,
      adiantamentoMotorista: r.adiantamentoMotorista || 0,
      dataAdiantamento: r.dataAdiantamento,
      descontosMotorista: r.descontosMotorista || 0,
      saldoMotorista: r.saldoMotorista || 0,
      dataPagamentoSaldo: r.dataPagamentoSaldo,
      statusCanhoto: r.statusCanhoto,
      motoristaId: r.motoristaId,
      motorista: r.motorista,
      motoristaTipo: r.motorista?.tipo || null,
      motoristaValorDiaria: r.motorista?.valorDiaria || 0,
      donoVeiculo: r.veiculo?.dono || null,
      favorecido: r.veiculo?.dono?.nome || r.motorista?.nome || null,
      isRota: true,
      rotaEntregas: r.entregas.map((e: any) => ({ codigo: e.codigo, razaoSocial: e.razaoSocial })),
      notas: r.entregas.flatMap((e: any) => e.notas),
      _count: { notas: r.entregas.length },
      dataEntrega: r.data,
      dataRef: r.data || r.createdAt,
      createdAt: r.createdAt,
    }))
  ].sort((a, b) => {
    const dateA = new Date(a.createdAt).getTime();
    const dateB = new Date(b.createdAt).getTime();
    return dateB - dateA;
  });

  // Agrupar DIARIA: apenas uma diária por motorista por dia
  // Mantém todas as viagens visíveis, mas ajusta o valorMotorista para exibição
  // (extras = 0). O valor gravado fica em valorMotoristaOriginal, que é o que o
  // formulario de edicao deve carregar e devolver na gravacao.
  const diariaVistos = new Map<string, string>(); // chave "motoristaId_YYYY-MM-DD" → codigo da viagem principal
  for (const v of viagens) {
    if (v.motoristaTipo === "DIARIA" && v.motoristaId) {
      v.valorMotoristaOriginal = v.valorMotorista;
      const dateStr = v.dataRef ? new Date(v.dataRef).toISOString().slice(0, 10) : "sem-data";
      const key = `${v.motoristaId}_${dateStr}`;
      if (!diariaVistos.has(key)) {
        // Primeira viagem deste motorista nesta data → mantém o valor da diária
        diariaVistos.set(key, v.codigo);
        v.valorMotorista = v.motoristaValorDiaria || v.valorMotorista;
        v.saldoMotorista = calcularSaldoMotorista(v);
        v.isDiariaPrincipal = true;
      } else {
        // Viagem adicional do mesmo dia → valor motorista = 0 (diária já cobrada)
        v.valorMotorista = 0;
        v.saldoMotorista = calcularSaldoMotorista(v);
        v.isDiariaExtra = true;
        v.diariaCobradaEm = diariaVistos.get(key);
      }
      v.diariaData = dateStr;
    }
  }

  // Contar saídas (rotas) e entregas diretas separadamente para cada diária
  for (const v of viagens) {
    if (v.isDiariaPrincipal && v.motoristaId) {
      const dateStr = v.diariaData;
      const mesmodia = viagens.filter((x: any) => x.motoristaId === v.motoristaId && x.diariaData === dateStr);
      const rotas = mesmodia.filter((x: any) => x.isRota);
      const diretas = mesmodia.filter((x: any) => !x.isRota);
      // Saídas = quantidade de rotas (cada rota = 1 saída do caminhão)
      // Se não houver rotas, conta as entregas diretas como saídas
      v.diariaQtdSaidas = rotas.length > 0 ? rotas.length : diretas.length;
      v.diariaQtdDiretas = diretas.length;
      v.diariaQtdRotas = rotas.length;
    }
  }

  // Aggregate totals (com valores já ajustados)
  const totais = viagens.reduce((acc: any, v: any) => {
    // Saldo só deixa de ser pendente quando a data de pagamento já chegou (hoje ou antes)
    const saldoPendenteViagem = isPago(v.dataPagamentoSaldo) ? 0 : v.saldoMotorista;
    return {
      valorMotorista: (acc.valorMotorista || 0) + v.valorMotorista,
      adiantamentoMotorista: (acc.adiantamentoMotorista || 0) + (v.adiantamentoMotorista || 0),
      saldoMotorista: (acc.saldoMotorista || 0) + saldoPendenteViagem,
      valorSaida: (acc.valorSaida || 0) + (v.valorSaida || 0),
      valorDescarga: (acc.valorDescarga || 0) + (v.valorDescarga || 0),
      descontosMotorista: (acc.descontosMotorista || 0) + (v.descontosMotorista || 0),
    };
  }, {});

  return { viagens, totais };
}
