import { NextRequest, NextResponse } from "next/server";
import { requireApi } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { logFromRequest } from "@/lib/audit";
import { parseNFProducts } from "@/lib/nf-produtos";
import { escolherRegra } from "@/lib/paletizacao/regras";
import { calcularDescarga } from "@/lib/descarga-calc";
import { realinharAvariasDaEntrega } from "@/lib/avaria-entrega";
import { baixarOcorrenciasAbertas, resolucaoAutomatica } from "@/lib/ocorrencia-baixa";
import { registrarStatus } from "@/lib/status-historico";
import { calcularSaldoMotorista } from "@/lib/saldo-motorista";

const MS_PER_DAY = 1000 * 60 * 60 * 24;

// Dias de armazenagem entre a entrada e a saida, com as horas zeradas.
function diasEntreDatas(entrada: Date | string, saida: Date | string): number {
  const dataEntrada = new Date(entrada); dataEntrada.setHours(0, 0, 0, 0);
  const dataSaida = new Date(saida); dataSaida.setHours(0, 0, 0, 0);
  return Math.max(0, Math.floor((dataSaida.getTime() - dataEntrada.getTime()) / MS_PER_DAY));
}

// Armazenagem por emitente (embarcador) das NFs, a partir de TabelaArmazenagem.
// Regra unica: usada na exibicao (GET) e na gravacao (PUT). Sem saida, conta ate
// hoje. Sem chegada, conta desde a criacao da entrega.
async function calcularArmazenagem(e: {
  dataChegada: Date | null;
  createdAt: Date;
  dataEntrega: Date | null;
  quantidadePaletes: number;
  notas: { emitenteCnpj: string }[];
}) {
  if (e.quantidadePaletes <= 0 || e.notas.length === 0) return null;
  const emitentesCnpjs = Array.from(new Set(e.notas.map((n) => n.emitenteCnpj).filter(Boolean)));
  if (emitentesCnpjs.length === 0) return null;
  const tabelas = await prisma.tabelaArmazenagem.findMany({ where: { cnpjCliente: { in: emitentesCnpjs } } });
  if (tabelas.length === 0) return null;

  const diasDecorridos = diasEntreDatas(e.dataChegada || e.createdAt, e.dataEntrega || new Date());
  const porFornecedor = tabelas.map((t) => {
    const diasCobraveis = Math.max(0, diasDecorridos - (t.diasFree || 0));
    const valorCalculado = diasCobraveis * (t.valorPaleteDia || 0) * (e.quantidadePaletes || 0);
    return {
      cnpjFornecedor: t.cnpjCliente,
      nomeFornecedor: t.nomeCliente,
      diasFree: t.diasFree,
      valorPaleteDia: t.valorPaleteDia,
      diasCobraveis,
      valorCalculado,
    };
  });

  return {
    diasDecorridos,
    emAberto: !e.dataEntrega,
    fornecedores: porFornecedor,
    valorTotal: porFornecedor.reduce((s, f) => s + f.valorCalculado, 0),
  };
}

// Campos que o sistema controla. A UI nunca os envia; se enviasse, mudaria
// estado fora da regra (rota, fatura, token de upload, timestamps).
const CAMPOS_DO_SISTEMA = [
  "uploadToken", "uploadTokenExpira", "faturaId", "fatura", "updatedAt",
  "clienteId", "rotaId", "ordemRota",
  "motoristaCompl", "veiculoCompl", "qualidade", "posicoes", "historicoStatus",
  "anexos", "avarias", "contasPagar", "lancamentos", "depositoItens", "notasServico",
  "diarias", "solicitacoesTicket", "mensagensWhats",
];

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireApi();
  if (!auth.ok) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  const entrega = await prisma.entrega.findUnique({
    where: { id: params.id },
    include: {
      // Onde o motorista estava ao mandar o canhoto. Ordenado do mais recente,
      // e limitado: e prova de presenca, nao historico de rastreamento.
      posicoes: { orderBy: { registradaEm: "desc" }, take: 5 },
      motorista: true,
      veiculo: { include: { dono: { select: { id: true, nome: true, telefone: true } } } },
      motoristaCompl: true,
      veiculoCompl: { include: { dono: { select: { id: true, nome: true, telefone: true } } } },
      rota: true,
      notas: { orderBy: { createdAt: "asc" }, include: { cte: { select: { id: true, numero: true, serie: true, dataEmissao: true, valorReceber: true, valorPedagio: true, emitenteCnpj: true, emitenteNome: true, tomadorCnpj: true, tomadorNome: true, chaveAcesso: true } } } },
      ocorrencias: { orderBy: { createdAt: "desc" } },
      // Vinculo de recusa parcial: de onde a NF veio e para onde as NFs que voltaram seguiram.
      entregaOrigem: {
        select: {
          id: true, codigo: true, status: true,
          ocorrencias: { where: { notasIds: { isEmpty: false } }, orderBy: { createdAt: "desc" }, take: 1, select: { tipo: true, descricao: true, createdAt: true, notasIds: true } },
        },
      },
      entregasDerivadas: {
        orderBy: { createdAt: "asc" },
        select: { id: true, codigo: true, status: true, createdAt: true, notas: { select: { id: true, numero: true } } },
      },
      cliente: true,
      qualidade: { select: { id: true } },
      notasServico: { orderBy: { dataEmissao: "desc" } },
      diarias: { orderBy: { dataOcorrencia: "desc" } },
    },
  });

  if (!entrega) return NextResponse.json({ error: "Não encontrada" }, { status: 404 });

  // Fetch palletizing rules for this client & the emitters of the NFs
  const emitentesCnpjs = Array.from(new Set(entrega.notas.map((n: any) => n.emitenteCnpj).filter(Boolean))) as string[];
  const cleanClienteCnpj = String(entrega.cnpj).replace(/\D/g, "");
  const cleanEmitentesCnpjs = emitentesCnpjs.map((c: string) => String(c).replace(/\D/g, ""));

  const normas = await prisma.normaPaletizacao.findMany({
    where: {
      clienteCnpj: cleanClienteCnpj,
      fornecedorCnpj: { in: cleanEmitentesCnpjs }
    }
  });

  const normasMap = new Map<string, any>();
  for (const n of normas) {
    normasMap.set(`${n.fornecedorCnpj}_${n.codigoProduto}`, n);
  }

  // Cliente com limite de altura de palete: o SKU ainda sem norma confirmada
  // ganha o selo "Confirmar altura" para o conferente montar e fotografar.
  const regrasPalete = await prisma.regraPaletizacaoCliente.findMany({ where: { clienteCnpjRaiz: cleanClienteCnpj.slice(0, 8) } });
  const limiteAltura = (fornecedor: string) => {
    const r = escolherRegra(regrasPalete, cleanClienteCnpj, fornecedor);
    return r?.tipo === "ALTURA_MAX_CM" ? r.alturaMaxCm ?? null : null;
  };

  let totalPaletesEstimadosEntrega = 0;

  // Parse XML of each NF to include products, additional data and palletizing rules
  const notasComProdutos = entrega.notas.map((nf: any) => {
    const { produtos, infAdicionais, infFisco, emitente } = parseNFProducts(nf.xmlOriginal);
    const cleanFornecedorCnpj = String(nf.emitenteCnpj).replace(/\D/g, "");

    const limiteAlturaCm = limiteAltura(cleanFornecedorCnpj);
    const produtosComNormas = produtos.map((p: any) => {
      const key = `${cleanFornecedorCnpj}_${p.codigo}`;
      const norma = normasMap.get(key);
      const confirmarAltura = !!limiteAlturaCm && norma?.origem !== "CONFIRMADA";

      if (norma) {
        const paletesEstimados = p.quantidade / (norma.quantidadeCaixasPalete || 1);
        totalPaletesEstimadosEntrega += paletesEstimados;
        return {
          ...p,
          norma: {
            lastro: norma.lastro,
            altura: norma.altura,
            quantidadeCaixasPalete: norma.quantidadeCaixasPalete,
            embalagem: norma.embalagem,
            origem: norma.origem,
            confirmadaPor: norma.confirmadaPor,
            confirmadaEm: norma.confirmadaEm,
          },
          paletesEstimados,
          limiteAlturaCm,
          confirmarAltura,
        };
      }
      return { ...p, norma: null, paletesEstimados: 0, limiteAlturaCm, confirmarAltura };
    });

    const { xmlOriginal, ...nfSemXml } = nf;
    return { ...nfSemXml, produtos: produtosComNormas, infAdicionais, infFisco, emitente };
  });

  // Armazenagem por emitente das NFs (mesma regra usada na gravacao do PUT)
  const armazenagemCalc = await calcularArmazenagem(entrega);

  // Trilha do que o motorista fez pelo link. So este tipo de evento: e o que
  // distingue "o motorista confirmou" de "a equipe mudou o status".
  const eventosMotorista = await prisma.auditLog.findMany({
    where: { recursoTipo: "entrega", recursoId: params.id, tipo: "ENTREGA_STATUS_MOTORISTA" },
    orderBy: { timestamp: "asc" },
    select: { id: true, timestamp: true, ip: true, detalhes: true },
  });

  return NextResponse.json({ ...entrega, notas: notasComProdutos, armazenagemCalc, totalPaletesEstimados: totalPaletesEstimadosEntrega, eventosMotorista });
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireApi();
  if (!auth.ok) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  const session = auth.session;

  try {
    const body = await req.json();

    // Destinatário vem do XML da NF: só ADMIN altera. Para os demais o campo é
    // descartado em silêncio (a UI manda o formulário inteiro). Para o ADMIN, o
    // de/para das alterações vai para a auditoria.
    const CAMPOS_DESTINATARIO = ["razaoSocial", "cidade", "uf", "endereco", "bairro", "cep"] as const;
    const alteracoesDestinatario: Record<string, { de: string; para: string }> = {};
    if (CAMPOS_DESTINATARIO.some((campo) => campo in body)) {
      if (auth.user.role !== "ADMIN") {
        for (const campo of CAMPOS_DESTINATARIO) delete body[campo];
      } else {
        const atualDest: Record<string, unknown> =
          (await prisma.entrega.findUnique({ where: { id: params.id }, select: { razaoSocial: true, cidade: true, uf: true, endereco: true, bairro: true, cep: true } })) ?? {};
        const texto = (v: unknown) => (v == null ? "" : String(v).trim());
        for (const campo of CAMPOS_DESTINATARIO) {
          if (!(campo in body)) continue;
          const de = texto(atualDest[campo]);
          const para = texto(body[campo]);
          if (de !== para) alteracoesDestinatario[campo] = { de, para };
        }
      }
    }

    // Recalcular saldo pendente automaticamente
    const valorFrete = body.valorFrete ?? undefined;
    const adiantamento = body.adiantamento ?? undefined;

    const data: any = { ...body };

    // Ao finalizar entrega, marcar canhoto como recebido (a baixa das ocorrências fica logo antes do update).
    // NÃO sobrescrever dataEntrega: se veio no body usa; senão preserva a existente.
    // Se não existir data em lugar nenhum, rejeita (frontend deve pedir a data ao usuário).
    if (data.status === "FINALIZADO" || data.status === "ENTREGUE") {
      if (!data.dataEntrega) {
        const existente = await prisma.entrega.findUnique({
          where: { id: params.id },
          select: { dataEntrega: true },
        });
        if (!existente?.dataEntrega) {
          return NextResponse.json(
            { error: "DATA_ENTREGA_OBRIGATORIA", message: "Informe a data em que a entrega foi realizada." },
            { status: 400 }
          );
        }
        delete data.dataEntrega;
      }

      if (data.status === "FINALIZADO") {
        data.statusCanhoto = "RECEBIDO";
      }
    }

    // Preservar dataChegada: se veio como vazio/null, remover do payload para não sobrescrever
    // A dataChegada só deve mudar quando o usuário explicitamente define uma data no formulário de edição
    const dataChegadaExplicit = data.dataChegada;
    if (!dataChegadaExplicit || dataChegadaExplicit === "") {
      delete data.dataChegada;
    }

    // Transformar strings vazias (UI blank fields) in nulos para o Prisma
    // Exceto dataChegada que já foi tratada acima
    Object.keys(data).forEach((key) => {
      if (key === "dataChegada") return; // já tratado
      if (data[key] === "") {
        data[key] = null;
      }
    });

    if (data.dataChegada) data.dataChegada = new Date(data.dataChegada);
    if (data.dataAgendada) data.dataAgendada = new Date(data.dataAgendada);
    if (data.dataEntrega) data.dataEntrega = new Date(data.dataEntrega);
    if (data.dataPagamento) data.dataPagamento = new Date(data.dataPagamento);
    if (data.dataAdiantamento) data.dataAdiantamento = new Date(data.dataAdiantamento);
    if (data.dataPagamentoSaldo) data.dataPagamentoSaldo = new Date(data.dataPagamentoSaldo);
    if (data.dataAdiantamentoCompl) data.dataAdiantamentoCompl = new Date(data.dataAdiantamentoCompl);
    if (data.dataPagamentoSaldoCompl) data.dataPagamentoSaldoCompl = new Date(data.dataPagamentoSaldoCompl);

    if (data.motoristaId) {
      // Apenas recalcula se não vier explícito na request
      if (valorFrete === undefined && body.valorMotorista === undefined) {
        const moto = await prisma.motorista.findUnique({ where: { id: data.motoristaId }, select: { tipo: true, valorDiaria: true } });
        if (moto) {
          if (moto.tipo === "FROTA") data.valorMotorista = 0;
          else if (moto.tipo === "DIARIA") {
            // Verificar se já existe outra rota ou entrega direta para este motorista na mesma data
            const entregaAtual = await prisma.entrega.findUnique({ where: { id: params.id }, select: { dataAgendada: true } });
            const entregaDate = data.dataAgendada || entregaAtual?.dataAgendada || new Date();
            const diaInicio = new Date(entregaDate); diaInicio.setHours(0,0,0,0);
            const diaFim = new Date(entregaDate); diaFim.setHours(23,59,59,999);
            const [rotasMesmoDia, entregasMesmoDia] = await Promise.all([
              prisma.rota.count({ where: { motoristaId: data.motoristaId, data: { gte: diaInicio, lte: diaFim }, status: { not: "CANCELADA" } } }),
              prisma.entrega.count({ where: { id: { not: params.id }, motoristaId: data.motoristaId, rotaId: null, dataAgendada: { gte: diaInicio, lte: diaFim }, status: { notIn: ["PROGRAMADO", "EM_SEPARACAO"] } } }),
            ]);
            data.valorMotorista = (rotasMesmoDia + entregasMesmoDia) === 0 ? (moto.valorDiaria || 0) : 0;
          }
        }
      }
    }

    // Calcular saldo automaticamente se frete ou adiantamento mudou
    if (valorFrete !== undefined || adiantamento !== undefined) {
      const current = await prisma.entrega.findUnique({ where: { id: params.id } });
      const frete = valorFrete ?? current?.valorFrete ?? 0;
      const adt = adiantamento ?? current?.adiantamento ?? 0;
      data.saldoPendente = frete - adt;
    }

    // Calcular saldo do motorista automaticamente se valores do motorista mudaram
    const valorMotorista = body.valorMotorista ?? undefined;
    const valorSaida = body.valorSaida ?? undefined;
    const valorDescarga = body.valorDescarga ?? undefined;
    const adiantamentoMotorista = body.adiantamentoMotorista ?? undefined;
    const descontosMotorista = body.descontosMotorista ?? undefined;

    if (
      valorMotorista !== undefined ||
      valorSaida !== undefined ||
      adiantamentoMotorista !== undefined ||
      descontosMotorista !== undefined
    ) {
      const current = await prisma.entrega.findUnique({ where: { id: params.id } });
      const vMotorista = valorMotorista ?? current?.valorMotorista ?? 0;
      const vSaida = valorSaida ?? current?.valorSaida ?? 0;
      const vAdiantamento = adiantamentoMotorista ?? current?.adiantamentoMotorista ?? 0;
      const vDescontos = descontosMotorista ?? current?.descontosMotorista ?? 0;
      data.saldoMotorista = calcularSaldoMotorista({
        valorMotorista: vMotorista,
        adiantamentoMotorista: vAdiantamento,
        valorSaida: vSaida,
        descontosMotorista: vDescontos,
      });
    }

    // Auto-recalcula descarga quando paletes ou veiculo mudam E valorDescarga
    // nao foi enviado explicitamente (respeita override manual).
    if (valorDescarga === undefined && (body.quantidadePaletes !== undefined || body.veiculoId !== undefined)) {
      const current = await prisma.entrega.findUnique({
        where: { id: params.id },
        select: { cnpj: true, quantidadePaletes: true, veiculoId: true },
      });
      if (current) {
        const calc = await calcularDescarga({
          cnpj: current.cnpj,
          quantidadePaletes: body.quantidadePaletes ?? current.quantidadePaletes,
          veiculoId: body.veiculoId ?? current.veiculoId,
        });
        if (calc.valor > 0) data.valorDescarga = calc.valor;
      }
    }

    // Calcular saldo do complementar
    const valorMotoristaCompl = body.valorMotoristaCompl ?? undefined;
    const valorSaidaCompl = body.valorSaidaCompl ?? undefined;
    const adiantamentoMotoristaCompl = body.adiantamentoMotoristaCompl ?? undefined;
    const descontosMotoristaCompl = body.descontosMotoristaCompl ?? undefined;

    if (
      valorMotoristaCompl !== undefined ||
      valorSaidaCompl !== undefined ||
      adiantamentoMotoristaCompl !== undefined ||
      descontosMotoristaCompl !== undefined
    ) {
      const current = await prisma.entrega.findUnique({ where: { id: params.id } });
      const vMotoristaCompl = valorMotoristaCompl ?? current?.valorMotoristaCompl ?? 0;
      const vSaidaCompl = valorSaidaCompl ?? current?.valorSaidaCompl ?? 0;
      const vAdiantamentoCompl = adiantamentoMotoristaCompl ?? current?.adiantamentoMotoristaCompl ?? 0;
      const vDescontosCompl = descontosMotoristaCompl ?? current?.descontosMotoristaCompl ?? 0;
      data.saldoMotoristaCompl = vMotoristaCompl - vAdiantamentoCompl - vSaidaCompl - vDescontosCompl;
    }

    // Armazenagem: mesma regra do GET (emitentes das NFs, horas zeradas, criacao
    // quando falta a chegada). Grava so com a saida ja definida.
    {
      const current = await prisma.entrega.findUnique({
        where: { id: params.id },
        include: { notas: { select: { emitenteCnpj: true } } },
      });
      if (current) {
        const chegada = "dataChegada" in data ? data.dataChegada : current.dataChegada;
        const dataEntrega = "dataEntrega" in data ? data.dataEntrega : current.dataEntrega;
        const paletes = data.quantidadePaletes ?? current.quantidadePaletes ?? 0;

        if (dataEntrega) {
          data.diasArmazenagem = diasEntreDatas(chegada || current.createdAt, dataEntrega);
          const calc = await calcularArmazenagem({
            dataChegada: chegada,
            createdAt: current.createdAt,
            dataEntrega,
            quantidadePaletes: paletes,
            notas: current.notas,
          });
          if (calc) data.valorArmazenagem = calc.valorTotal;
        }
      }
    }

    // Remove relational fields that can't be set directly
    delete data.notas;
    delete data.motorista;
    delete data.veiculo;
    delete data.rota;
    delete data.cliente;
    delete data.ocorrencias;
    delete data._count;
    delete data.id;
    delete data.codigo;
    delete data.createdAt;
    for (const campo of CAMPOS_DO_SISTEMA) delete data[campo];

    // Concluir a entrega ou tirá-la de OCORRENCIA encerra as ocorrências que
    // ainda estão abertas. O "Resolver Ocorrência" baixa antes, com o texto do
    // usuário, então aqui normalmente não sobra nada. Fica antes do update para
    // a resposta já trazer as ocorrências atualizadas.
    const statusAnterior = data.status
      ? (await prisma.entrega.findUnique({ where: { id: params.id }, select: { status: true } }))?.status
      : undefined;
    if (data.status) {
      const resolucao = resolucaoAutomatica(statusAnterior, data.status);
      if (resolucao) await baixarOcorrenciasAbertas(prisma, { id: params.id }, resolucao);
    }

    const entrega = await prisma.entrega.update({
      where: { id: params.id },
      data,
      include: {
        motorista: true,
        veiculo: true,
        motoristaCompl: true,
        veiculoCompl: true,
        rota: true,
        notas: { orderBy: { createdAt: "asc" } },
        ocorrencias: { orderBy: { createdAt: "desc" } },
        // Igual ao GET: sem isso o front perde `entrega.cliente` (e o telefone
        // usado no aviso por WhatsApp) até o próximo refresh.
        cliente: true,
      },
    });
    if (data.status) {
      await registrarStatus(prisma, { entregaId: params.id, de: statusAnterior, para: data.status }, "EQUIPE", auth.user.id);
    }

    // Fetch palletizing rules pra enriquecer os produtos (mesma lógica do GET) —
    // sem isso, o frontend perde `p.norma` no response do PATCH e a aba
    // Paletização mostra "Sem norma" até o próximo refresh.
    const emitentesCnpjsRes = Array.from(new Set(entrega.notas.map((n: any) => n.emitenteCnpj).filter(Boolean))) as string[];
    const cleanClienteCnpj = String(entrega.cnpj).replace(/\D/g, "");
    const cleanEmitentesCnpjsRes = emitentesCnpjsRes.map((c) => String(c).replace(/\D/g, ""));
    const normasRes = await prisma.normaPaletizacao.findMany({
      where: { clienteCnpj: cleanClienteCnpj, fornecedorCnpj: { in: cleanEmitentesCnpjsRes } },
    });
    const normasMapRes = new Map<string, any>();
    for (const n of normasRes) {
      normasMapRes.set(`${n.fornecedorCnpj}_${n.codigoProduto}`, n);
    }

    // Parse XML of each NF to include products, additional data and palletizing rules
    const notasComProdutos = entrega.notas.map((nf) => {
      const { produtos, infAdicionais, infFisco, emitente } = parseNFProducts(nf.xmlOriginal);
      const cleanFornecedorCnpj = String(nf.emitenteCnpj).replace(/\D/g, "");
      const produtosComNormas = produtos.map((p: any) => {
        const norma = normasMapRes.get(`${cleanFornecedorCnpj}_${p.codigo}`);
        if (norma) {
          const paletesEstimados = p.quantidade / (norma.quantidadeCaixasPalete || 1);
          return {
            ...p,
            norma: {
              lastro: norma.lastro,
              altura: norma.altura,
              quantidadeCaixasPalete: norma.quantidadeCaixasPalete,
              embalagem: norma.embalagem,
            },
            paletesEstimados,
          };
        }
        return { ...p, norma: null, paletesEstimados: 0 };
      });
      const { xmlOriginal, ...nfSemXml } = nf;
      return { ...nfSemXml, produtos: produtosComNormas, infAdicionais, infFisco, emitente };
    });

    // Compute armazenagem automatically from TabelaArmazenagem per fornecedor/emitente das NFs
    let armazenagemCalc: any = null;
    if (entrega.quantidadePaletes > 0 && entrega.notas.length > 0) {
      const emitentesCnpjs = Array.from(new Set(entrega.notas.map((n: any) => n.emitenteCnpj).filter(Boolean))) as string[];
      if (emitentesCnpjs.length > 0) {
        const tabelas = await prisma.tabelaArmazenagem.findMany({
          where: { cnpjCliente: { in: emitentesCnpjs } },
        });
        if (tabelas.length > 0) {
          const MS_PER_DAY = 1000 * 60 * 60 * 24;
          const entrada = entrega.dataChegada || entrega.createdAt;
          const saida = entrega.dataEntrega || new Date();
          const dataEntrada = new Date(entrada); dataEntrada.setHours(0, 0, 0, 0);
          const dataSaida = new Date(saida); dataSaida.setHours(0, 0, 0, 0);
          const diasDecorridos = Math.max(0, Math.floor((dataSaida.getTime() - dataEntrada.getTime()) / MS_PER_DAY));

          const porFornecedor = tabelas.map((t: any) => {
            const diasCobraveis = Math.max(0, diasDecorridos - (t.diasFree || 0));
            const valorCalculado = diasCobraveis * (t.valorPaleteDia || 0) * (entrega.quantidadePaletes || 0);
            return {
              cnpjFornecedor: t.cnpjCliente,
              nomeFornecedor: t.nomeCliente,
              diasFree: t.diasFree,
              valorPaleteDia: t.valorPaleteDia,
              diasCobraveis,
              valorCalculado,
            };
          });

          armazenagemCalc = {
            diasDecorridos,
            emAberto: !entrega.dataEntrega,
            fornecedores: porFornecedor,
            valorTotal: porFornecedor.reduce((s: number, f: any) => s + f.valorCalculado, 0),
          };
        }
      }
    }

    // Auditoria
    const sessionUser = (session.user as any);
    await logFromRequest(req, "ENTREGA_EDITADA", {
      user: { id: sessionUser?.id, email: sessionUser?.email, name: sessionUser?.name, role: sessionUser?.role },
      recursoTipo: "entrega",
      recursoId: entrega.id,
      recursoDesc: `${entrega.codigo} · ${entrega.razaoSocial}`,
      detalhes: {
        camposAlterados: Object.keys(data),
        ...(Object.keys(alteracoesDestinatario).length > 0 ? { destinatario: alteracoesDestinatario } : {}),
      },
    });

    return NextResponse.json({ ...entrega, notas: notasComProdutos, armazenagemCalc });
  } catch (error: any) {
    console.error("Erro no PUT /api/entregas/[id]:", error);
    return NextResponse.json({ error: error.message || "Erro interno ao atualizar a entrega" }, { status: 500 });
  }
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireApi();
  if (!auth.ok) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  const session = auth.session;

  const body = await req.json();
  if (body.action !== "separar" || !Array.isArray(body.notaIds) || body.notaIds.length === 0) {
    return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });
  }

  const entregaOrigem = await prisma.entrega.findUnique({
    where: { id: params.id },
    include: { notas: true },
  });
  if (!entregaOrigem) return NextResponse.json({ error: "Entrega não encontrada" }, { status: 404 });

  const notasParaSeparar = entregaOrigem.notas.filter((n) => body.notaIds.includes(n.id));
  if (notasParaSeparar.length === 0) return NextResponse.json({ error: "Nenhuma nota válida selecionada" }, { status: 400 });
  if (notasParaSeparar.length === entregaOrigem.notas.length) return NextResponse.json({ error: "Não é possível separar todas as notas. Mova pelo menos uma." }, { status: 400 });

  // Calcular totais da nova entrega
  const pesoTotal = notasParaSeparar.reduce((s, n) => s + n.pesoBruto, 0);
  const volumeTotal = notasParaSeparar.reduce((s, n) => s + n.volumes, 0);

  // Gerar código para nova entrega
  const count = await prisma.entrega.count();
  const codigo = notasParaSeparar.map((n) => n.numero).join(" / ");

  // Criar nova entrega com dados do mesmo destinatário. Herda dataChegada e a
  // agenda da original: a agenda ja foi definida (muitas vezes pelo "Separar por
  // agenda", a partir dos dados adicionais) e separar notas nao a muda.
  // Criar a nova entrega, mover as notas e recalcular a original: tudo ou nada.
  // Só mexe nas notas já validadas acima (que pertencem a esta entrega).
  const idsSeparar = notasParaSeparar.map((n) => n.id);
  const notasRestantes = entregaOrigem.notas.filter((n) => !idsSeparar.includes(n.id));
  const novoCodigo = notasRestantes.map((n) => n.numero).join(" / ");
  const novaEntrega = await prisma.$transaction(async (tx) => {
    const nova = await tx.entrega.create({
      data: {
        codigo,
        cnpj: entregaOrigem.cnpj,
        razaoSocial: entregaOrigem.razaoSocial,
        cidade: entregaOrigem.cidade,
        uf: entregaOrigem.uf,
        endereco: entregaOrigem.endereco,
        bairro: entregaOrigem.bairro,
        cep: entregaOrigem.cep,
        pesoTotal,
        volumeTotal,
        status: entregaOrigem.status,
        dataChegada: entregaOrigem.dataChegada,
        dataAgendada: entregaOrigem.dataAgendada,
      },
    });

    // Mover notas para nova entrega
    await tx.notaFiscal.updateMany({
      where: { id: { in: idsSeparar } },
      data: { entregaId: nova.id },
    });

    // Recalcular totais da entrega original
    await tx.entrega.update({
      where: { id: params.id },
      data: {
        codigo: novoCodigo || entregaOrigem.codigo,
        pesoTotal: notasRestantes.reduce((s, n) => s + n.pesoBruto, 0),
        volumeTotal: notasRestantes.reduce((s, n) => s + n.volumes, 0),
      },
    });

    return nova;
  });

  // A avaria acompanha a NF que mudou de entrega
  await realinharAvariasDaEntrega(prisma, params.id);

  const sessionUser = (session.user as any);
  await logFromRequest(req, "ENTREGA_CRIADA", {
    user: { id: sessionUser?.id, email: sessionUser?.email, name: sessionUser?.name, role: sessionUser?.role },
    recursoTipo: "entrega",
    recursoId: novaEntrega.id,
    recursoDesc: `${novaEntrega.codigo} · ${novaEntrega.razaoSocial}`,
    detalhes: { acao: "separar", origemEntregaId: params.id, notasSeparadas: notasParaSeparar.length },
  });

  return NextResponse.json({ novaEntregaId: novaEntrega.id, notasSeparadas: notasParaSeparar.length }, { status: 201 });
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireApi();
  if (!auth.ok) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  const session = auth.session;

  const user = (session.user as any);
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Sem permissão" }, { status: 403 });

  const entregaInfo = await prisma.entrega.findUnique({
    where: { id: params.id },
    select: { codigo: true, razaoSocial: true, _count: { select: { notas: true } } },
  });

  // Deletar registros relacionados antes de deletar a entrega (tudo ou nada)
  await prisma.$transaction([
    prisma.notaFiscal.deleteMany({ where: { entregaId: params.id } }),
    prisma.entrega.delete({ where: { id: params.id } }),
  ]);

  await logFromRequest(req, "ENTREGA_APAGADA", {
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
    recursoTipo: "entrega",
    recursoId: params.id,
    recursoDesc: entregaInfo ? `${entregaInfo.codigo} · ${entregaInfo.razaoSocial}` : params.id,
    detalhes: { notasApagadas: entregaInfo?._count.notas || 0 },
  });

  return NextResponse.json({ ok: true });
}
