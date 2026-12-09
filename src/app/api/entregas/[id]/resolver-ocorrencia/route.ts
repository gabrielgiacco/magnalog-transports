import { NextRequest, NextResponse } from "next/server";
import type { Prisma, StatusEntrega } from "@prisma/client";
import { requireApi } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { logFromRequest } from "@/lib/audit";
import { baixarOcorrenciasAbertas, resolucaoAutomatica } from "@/lib/ocorrencia-baixa";
import { registrarStatus } from "@/lib/status-historico";

// Resolve a ocorrencia e tira a entrega de OCORRENCIA numa unica transacao.
// Antes, a tela fazia dois PUTs: se o segundo falhasse (ex.: entrega sem
// dataEntrega, 400 DATA_ENTREGA_OBRIGATORIA), a ocorrencia ficava resolvida e a
// entrega presa em OCORRENCIA, o que a arquivava. Aqui tudo e validado antes e
// so depois grava.

const STATUS_RESOLUCAO = ["FINALIZADO", "ENTREGUE", "EM_ROTA"];
const STATUS_COM_DATA = ["FINALIZADO", "ENTREGUE"];
const MS_PER_DAY = 1000 * 60 * 60 * 24;

// Data vinda como AAAA-MM-DD vira meio-dia local: nao cai no dia anterior por fuso.
function lerData(valor: string): Date | null {
  const texto = /^\d{4}-\d{2}-\d{2}$/.test(valor) ? `${valor}T12:00:00` : valor;
  const data = new Date(texto);
  return isNaN(data.getTime()) ? null : data;
}

// Dias de armazenagem e valor cobrado na saida: mesma regra do PUT de entregas.
async function armazenagemNaSaida(
  entrega: { dataChegada: Date | null; createdAt: Date; quantidadePaletes: number; notas: { emitenteCnpj: string }[] },
  dataEntrega: Date,
): Promise<{ diasArmazenagem: number; valorArmazenagem?: number }> {
  const inicio = new Date(entrega.dataChegada || entrega.createdAt); inicio.setHours(0, 0, 0, 0);
  const fim = new Date(dataEntrega); fim.setHours(0, 0, 0, 0);
  const diasArmazenagem = Math.max(0, Math.floor((fim.getTime() - inicio.getTime()) / MS_PER_DAY));

  const emitentes = Array.from(new Set(entrega.notas.map((n) => n.emitenteCnpj).filter(Boolean)));
  if (entrega.quantidadePaletes <= 0 || emitentes.length === 0) return { diasArmazenagem };
  const tabelas = await prisma.tabelaArmazenagem.findMany({ where: { cnpjCliente: { in: emitentes } } });
  if (tabelas.length === 0) return { diasArmazenagem };

  const valorArmazenagem = tabelas.reduce((soma, t) => {
    const diasCobraveis = Math.max(0, diasArmazenagem - (t.diasFree || 0));
    return soma + diasCobraveis * (t.valorPaleteDia || 0) * entrega.quantidadePaletes;
  }, 0);
  return { diasArmazenagem, valorArmazenagem };
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireApi();
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json().catch(() => ({}));
    const status: string = body.status;
    const devolucao = body.devolucaoFabrica as
      | { transportadora?: string; motorista?: string; placa?: string; dataCarregamento?: string }
      | undefined;

    if (!body.ocorrenciaId) {
      return NextResponse.json({ error: "Ocorrência não informada" }, { status: 400 });
    }
    if (!STATUS_RESOLUCAO.includes(status)) {
      return NextResponse.json({ error: "Status final inválido" }, { status: 400 });
    }

    // Devolucao a fabrica: mesmos campos e texto automatico da tela de entrega.
    let resolucao = typeof body.resolucao === "string" ? body.resolucao.trim() : "";
    let dataDevolucao: Date | null = null;
    let retorno: { transportadora: string; motorista: string; placa: string } | null = null;
    if (devolucao) {
      if (status !== "FINALIZADO") {
        return NextResponse.json({ error: "Devolução à fábrica exige status Finalizado" }, { status: 400 });
      }
      const transportadora = devolucao.transportadora?.trim() || "";
      const motorista = devolucao.motorista?.trim() || "";
      const placa = devolucao.placa?.trim() || "";
      if (!transportadora || !motorista || !placa || !devolucao.dataCarregamento) {
        return NextResponse.json({ error: "Preencha transportadora, motorista, placa e data do carregamento" }, { status: 400 });
      }
      retorno = { transportadora, motorista, placa };
      dataDevolucao = lerData(devolucao.dataCarregamento);
      if (!dataDevolucao) {
        return NextResponse.json({ error: "Data do carregamento inválida" }, { status: 400 });
      }
      const dataFmt = dataDevolucao.toLocaleDateString("pt-BR");
      const autoTxt = `Devolvido à Fábrica em ${dataFmt} — Transp: ${transportadora} · Mot: ${motorista} · Placa: ${placa}`;
      resolucao = resolucao ? `${autoTxt}\n${resolucao}` : autoTxt;
    }
    if (!resolucao) {
      return NextResponse.json({ error: "Informe a observação da resolução" }, { status: 400 });
    }

    const entrega = await prisma.entrega.findUnique({
      where: { id: params.id },
      select: {
        status: true,
        dataEntrega: true,
        dataChegada: true,
        createdAt: true,
        quantidadePaletes: true,
        notas: { select: { emitenteCnpj: true } },
      },
    });
    if (!entrega) {
      return NextResponse.json({ error: "Entrega não encontrada" }, { status: 404 });
    }

    const ocorrencia = await prisma.ocorrencia.findFirst({
      where: { id: body.ocorrenciaId, entregaId: params.id, resolvida: false },
    });
    if (!ocorrencia) {
      return NextResponse.json({ error: "Ocorrência em aberto não encontrada nesta entrega" }, { status: 404 });
    }

    // Data de entrega: a do devolucao, a informada, ou a que a entrega ja tem.
    // Sem nenhuma, nao finaliza (mesma regra do PUT de entregas).
    let dataEntrega: Date | null = dataDevolucao;
    if (!dataEntrega && body.dataEntrega) {
      dataEntrega = lerData(String(body.dataEntrega));
      if (!dataEntrega) {
        return NextResponse.json({ error: "Data de entrega inválida" }, { status: 400 });
      }
    }
    if (STATUS_COM_DATA.includes(status) && !dataEntrega && !entrega.dataEntrega) {
      return NextResponse.json(
        { error: "DATA_ENTREGA_OBRIGATORIA", message: "Informe a data em que a entrega foi realizada." },
        { status: 400 },
      );
    }
    const dataGravada = STATUS_COM_DATA.includes(status) ? dataEntrega ?? entrega.dataEntrega : null;

    const dados: Prisma.EntregaUncheckedUpdateInput = { status: status as StatusEntrega };
    if (dataGravada) {
      dados.dataEntrega = dataGravada;
      const armazenagem = await armazenagemNaSaida(entrega, dataGravada);
      dados.diasArmazenagem = armazenagem.diasArmazenagem;
      if (armazenagem.valorArmazenagem !== undefined) dados.valorArmazenagem = armazenagem.valorArmazenagem;
    }
    if (status === "FINALIZADO") dados.statusCanhoto = "RECEBIDO";
    if (retorno && dataDevolucao) {
      dados.dataDevolucaoFabrica = dataDevolucao;
      dados.transportadoraDevolucao = retorno.transportadora;
      dados.motoristaDevolucao = retorno.motorista;
      dados.placaDevolucao = retorno.placa;
    }

    const statusAnterior = entrega.status;
    const automatica = resolucaoAutomatica(statusAnterior, status);

    const ocorrenciaResolvida = await prisma.$transaction(async (tx) => {
      const resolvida = await tx.ocorrencia.update({
        where: { id: ocorrencia.id },
        data: { resolucao, resolvida: true, resolvidaEm: new Date() },
      });
      // Outras ocorrencias abertas da entrega seguem a mesma regra do PUT.
      if (automatica) await baixarOcorrenciasAbertas(tx, { id: params.id }, automatica);
      await tx.entrega.update({ where: { id: params.id }, data: dados });
      await registrarStatus(tx, { entregaId: params.id, de: statusAnterior, para: status }, "EQUIPE", auth.user.id);
      return resolvida;
    });

    await logFromRequest(req, "OCORRENCIA_RESOLVIDA", {
      user: { id: auth.user.id, email: auth.user.email, name: auth.user.nome, role: auth.user.role },
      recursoTipo: "ocorrencia",
      recursoId: ocorrenciaResolvida.id,
      recursoDesc: `${ocorrenciaResolvida.tipo} · entrega ${params.id}`,
      detalhes: { entregaId: params.id, resolucao, statusAnterior, statusFinal: status },
    });

    return NextResponse.json({ ocorrencia: ocorrenciaResolvida, status });
  } catch (error: any) {
    console.error("Erro ao resolver ocorrência:", error);
    return NextResponse.json({ error: error.message || "Erro interno ao resolver a ocorrência" }, { status: 500 });
  }
}
