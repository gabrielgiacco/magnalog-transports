import { NextRequest, NextResponse } from "next/server";
import { requireApi } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { logFromRequest } from "@/lib/audit";
import { numeroCiotValido } from "@/lib/ciot/operacao";

export const dynamic = "force-dynamic";

const PAPEIS = ["ADMIN", "FINANCEIRO", "OPERACIONAL"] as const;
const erro = (mensagem: string, status = 400) => NextResponse.json({ error: mensagem }, { status });

/**
 * Transicoes da operacao:
 *  - { numeroCiot }        RASCUNHO -> EMITIDO (numero gerado na e-Frete e colado aqui)
 *  - { acao: "encerrar" }  EMITIDO  -> ENCERRADO
 *  - { acao: "cancelar" }  RASCUNHO/EMITIDO -> CANCELADO (libera os CT-es)
 */
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireApi([...PAPEIS]);
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  if (!body) return erro("Corpo da requisição inválido");

  const op = await prisma.operacaoCiot.findUnique({ where: { id: params.id }, select: { id: true, status: true, numeroCiot: true } });
  if (!op) return erro("Operação não encontrada", 404);

  let data: any;
  let acao: string;
  if (body.numeroCiot !== undefined) {
    const numero = numeroCiotValido(body.numeroCiot);
    if (!numero) return erro("Número do CIOT inválido (12 dígitos, ou 16 com o código verificador)");
    if (op.status !== "RASCUNHO" && op.status !== "EMITIDO") return erro("Operação encerrada ou cancelada não muda o número");
    data = { numeroCiot: numero, status: "EMITIDO", emitidoEm: op.status === "RASCUNHO" ? new Date() : undefined };
    acao = "ciot-numero";
  } else if (body.acao === "encerrar") {
    if (op.status !== "EMITIDO") return erro("Só dá para encerrar um CIOT emitido");
    data = { status: "ENCERRADO", encerradoEm: new Date() };
    acao = "ciot-encerrado";
  } else if (body.acao === "cancelar") {
    if (op.status !== "RASCUNHO" && op.status !== "EMITIDO") return erro("Operação já encerrada ou cancelada");
    data = { status: "CANCELADO", canceladoEm: new Date() };
    acao = "ciot-cancelado";
  } else {
    return erro("Nada para alterar");
  }

  const operacao = await prisma.operacaoCiot.update({ where: { id: op.id }, data });

  const u = auth.session.user as any;
  await logFromRequest(req, "OUTRO", {
    user: { id: u?.id, email: u?.email, name: u?.name, role: u?.role },
    recursoTipo: "ciot",
    recursoId: op.id,
    recursoDesc: `CIOT ${operacao.numeroCiot || "rascunho"}`,
    detalhes: { acao, de: op.status, para: operacao.status, numeroAnterior: op.numeroCiot },
  });

  return NextResponse.json({ operacao });
}
