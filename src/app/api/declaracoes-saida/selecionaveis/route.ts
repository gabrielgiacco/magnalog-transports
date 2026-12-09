import { NextRequest, NextResponse } from "next/server";
import { requireApi } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { referenciaDaEntrega } from "@/lib/declaracao-saida";

export const dynamic = "force-dynamic";

// O que a busca da tela precisa achar alem da referencia: NF, placa,
// motorista e transportadora — da chegada (nas NFs), da entrega e da devolucao.
const ENTREGA_BUSCA = {
  codigo: true,
  razaoSocial: true,
  notas: { select: { numero: true, transportadoraChegada: true, motoristaChegada: true, placaChegada: true } },
  motorista: { select: { nome: true } },
  veiculo: { select: { placa: true } },
} as const;

const juntar = (...v: (string | null | undefined)[]) => v.filter(Boolean).join(" ");

function buscaDaEntrega(e: any): string {
  if (!e) return "";
  return juntar(
    e.codigo,
    ...(e.notas || []).flatMap((n: any) => [n.numero, n.transportadoraChegada, n.motoristaChegada, n.placaChegada]),
    e.motorista?.nome,
    e.veiculo?.placa,
  );
}

/**
 * Itens que ainda podem sair: avarias não resolvidas, notas de devolução
 * pendentes e ocorrências em aberto ou devolvidas à fábrica (ainda não
 * declaradas). Mesmo shape para as três origens, para
 * a tela renderizar tudo igual.
 */
export async function GET(_req: NextRequest) {
  const auth = await requireApi();
  if (!auth.ok) return auth.response;

  const [avarias, devolucoes, ocorrencias] = await Promise.all([
    prisma.avaria.findMany({
      where: { status: { not: "RESOLVIDA" } },
      orderBy: { dataOcorrencia: "desc" },
      take: 300,
      select: {
        id: true, codigo: true, descricao: true, valorPrejuizo: true, tipo: true,
        transportadoraChegada: true, motoristaChegada: true, placaChegada: true,
        notaFiscal: { select: { numero: true } },
        motorista: { select: { nome: true } },
        entrega: { select: ENTREGA_BUSCA },
      },
    }),
    prisma.notaDevolucao.findMany({
      where: { status: "PENDENTE" },
      orderBy: { createdAt: "desc" },
      take: 300,
      select: {
        id: true, numero: true, emitenteRazao: true, valorNota: true,
        avaria: {
          select: {
            codigo: true, transportadoraChegada: true, motoristaChegada: true, placaChegada: true,
            notaFiscal: { select: { numero: true } },
          },
        },
      },
    }),
    // Em aberto, ou resolvida como "Devolvido à Fábrica": a devolução fecha a
    // ocorrência justamente quando a carga sai, e é aí que a declaração é
    // emitida. A devolvida só sai da lista depois de entrar numa declaração.
    prisma.ocorrencia.findMany({
      where: {
        OR: [
          { resolvida: false },
          {
            entrega: { dataDevolucaoFabrica: { not: null } },
            NOT: { id: { in: await ocorrenciasJaDeclaradas() } },
          },
        ],
      },
      orderBy: { createdAt: "desc" },
      take: 300,
      select: {
        id: true, tipo: true, descricao: true, resolvida: true,
        entrega: {
          select: {
            ...ENTREGA_BUSCA,
            transportadoraDevolucao: true, motoristaDevolucao: true, placaDevolucao: true,
          },
        },
      },
    }),
  ]);

  return NextResponse.json({
    AVARIA: avarias.map((a) => ({
      id: a.id,
      referencia: a.codigo,
      descricao: a.descricao,
      detalhe: a.entrega?.razaoSocial || a.tipo,
      valor: a.valorPrejuizo || 0,
      busca: juntar(
        a.notaFiscal?.numero, a.transportadoraChegada, a.motoristaChegada, a.placaChegada,
        a.motorista?.nome, buscaDaEntrega(a.entrega),
      ),
    })),
    DEVOLUCAO: devolucoes.map((d) => ({
      id: d.id,
      referencia: `NF ${d.numero}`,
      descricao: d.emitenteRazao,
      detalhe: "",
      valor: d.valorNota || 0,
      busca: juntar(
        d.avaria?.codigo, d.avaria?.notaFiscal?.numero,
        d.avaria?.transportadoraChegada, d.avaria?.motoristaChegada, d.avaria?.placaChegada,
      ),
    })),
    OCORRENCIA: ocorrencias.map((o) => {
      const e = o.entrega;
      const devolvida = o.resolvida && !!e?.transportadoraDevolucao;
      return {
        id: o.id,
        referencia: referenciaDaEntrega(e),
        descricao: `${o.tipo} — ${o.descricao}`,
        detalhe: devolvida
          ? `Devolvida à fábrica · ${e!.transportadoraDevolucao} · ${e!.placaDevolucao || ""}`
          : e?.razaoSocial || "",
        valor: 0,
        busca: juntar(buscaDaEntrega(e), e?.transportadoraDevolucao, e?.motoristaDevolucao, e?.placaDevolucao),
        // Quem retirou, já informado na devolução: a tela usa para preencher a declaração.
        ...(devolvida
          ? { saida: { transportadora: e!.transportadoraDevolucao, motorista: e!.motoristaDevolucao, placa: e!.placaDevolucao } }
          : {}),
      };
    }),
  });
}

async function ocorrenciasJaDeclaradas(): Promise<string[]> {
  const itens = await prisma.declaracaoSaidaItem.findMany({
    where: { ocorrenciaId: { not: null } },
    select: { ocorrenciaId: true },
  });
  return itens.map((i) => i.ocorrenciaId!);
}
