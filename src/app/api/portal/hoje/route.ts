import { NextResponse } from "next/server";
import { requireApi } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { TIPOS_CANHOTO } from "@/lib/canhoto-pendente";
import { selectEntregaPortal } from "@/lib/portal-notas";
import { CONCLUIDA, EM_ANDAMENTO, grupoDoDia, inicioDoDia } from "@/lib/portal-hoje";

export const dynamic = "force-dynamic";

// Campos da NF que a lista e o detalhe do portal usam (sem o XML).
const CAMPOS_NOTA = {
  id: true, numero: true, serie: true, chaveAcesso: true, dataEmissao: true, valorNota: true,
  volumes: true, pesoBruto: true, emitenteCnpj: true, emitenteRazao: true,
  destinatarioCnpj: true, destinatarioRazao: true, cidade: true, uf: true, endereco: true, bairro: true, cep: true,
};

/** Quadro "Suas cargas hoje": NFs dos fornecedores autorizados, com a etapa do dia de cada uma. */
export async function GET() {
  const auth = await requireApi(["CLIENTE", "ADMIN"]);
  if (!auth.ok) return auth.response;

  const autorizados = await prisma.fornecedorAutorizado.findMany({
    where: { userId: auth.user.id },
    select: { cnpjEmitente: true },
  });
  const cnpjs = autorizados.map((a) => a.cnpjEmitente);
  if (!cnpjs.length) return NextResponse.json({ notas: [], atualizadoEm: new Date() });

  const inicio = inicioDoDia();
  const concluidaHoje = { para: { in: [...CONCLUIDA] }, em: { gte: inicio } };

  const notas = await prisma.notaFiscal.findMany({
    where: {
      emitenteCnpj: { in: cnpjs },
      cancelada: false,
      entrega: {
        OR: [
          { status: { in: [...EM_ANDAMENTO] } },
          { status: { in: [...CONCLUIDA] }, dataDevolucaoFabrica: null, historicoStatus: { some: concluidaHoje } },
        ],
      },
    },
    orderBy: { numero: "asc" },
    take: 500,
    select: {
      ...CAMPOS_NOTA,
      entrega: {
        select: {
          ...selectEntregaPortal(cnpjs),
          dataDevolucaoFabrica: true,
          historicoStatus: { where: concluidaHoje, select: { id: true }, take: 1 },
          _count: { select: { anexos: { where: { tipo: { in: TIPOS_CANHOTO as any } } } } },
        },
      },
    },
  });

  return NextResponse.json({
    atualizadoEm: new Date(),
    notas: notas.flatMap(({ entrega, ...nota }) => {
      if (!entrega) return [];
      const { historicoStatus, _count, dataDevolucaoFabrica, ...resto } = entrega;
      const grupo = grupoDoDia({
        status: resto.status,
        dataDevolucaoFabrica,
        concluidaHoje: historicoStatus.length > 0,
        temCanhoto: _count.anexos > 0,
      });
      return grupo ? [{ ...nota, entrega: resto, grupo }] : [];
    }),
  });
}
