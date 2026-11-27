import { NextRequest, NextResponse } from "next/server";
import { requireApi } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { logFromRequest } from "@/lib/audit";

/**
 * Grava quem deixou a carga (transportadora, motorista, CPF, placa) em varias
 * NFs de uma vez. Usado para completar NFs ja importadas pela tela da entrega.
 * Campo vazio limpa o valor.
 */
export async function PUT(req: NextRequest) {
  const auth = await requireApi();
  if (!auth.ok) return auth.response;
  const sessionUser = auth.session.user as any;

  const body = await req.json().catch(() => ({}));
  const notaIds: string[] = Array.isArray(body.notaIds) ? body.notaIds.filter((x: unknown) => typeof x === "string") : [];
  if (notaIds.length === 0) {
    return NextResponse.json({ error: "Selecione ao menos uma NF" }, { status: 400 });
  }

  const campo = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 200) : "") || null;
  const dados = {
    transportadoraChegada: campo(body.transportadoraChegada),
    motoristaChegada: campo(body.motoristaChegada),
    motoristaCpfChegada: campo(body.motoristaCpfChegada),
    placaChegada: campo(body.placaChegada),
  };

  const notas = await prisma.notaFiscal.findMany({
    where: { id: { in: notaIds } },
    select: { id: true, numero: true, entregaId: true },
  });
  if (notas.length === 0) return NextResponse.json({ error: "Nota fiscal nao encontrada" }, { status: 404 });

  await prisma.notaFiscal.updateMany({ where: { id: { in: notas.map((n) => n.id) } }, data: dados });

  await logFromRequest(req, "NF_EDITADA", {
    user: { id: sessionUser.id, email: sessionUser.email, name: sessionUser.name, role: sessionUser.role },
    recursoTipo: "nf",
    recursoId: notas[0].id,
    recursoDesc: `NF ${notas.map((n) => n.numero).join(", ")}`,
    detalhes: { acao: "dados de chegada da carga", ...dados, entregaId: notas[0].entregaId },
  });

  return NextResponse.json({ atualizadas: notas.length });
}
