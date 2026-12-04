import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApi } from "@/lib/api-auth";
import { motivoValido } from "@/lib/motivo-atraso";

// Grava por que a entrega nao saiu no dia agendado (pop-up ao entregar
// depois do agendamento). "Outros" exige o texto.
export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireApi(["ADMIN", "FINANCEIRO", "OPERACIONAL"]);
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const motivo = body?.motivo;
  const texto = typeof body?.texto === "string" ? body.texto.trim().slice(0, 300) : "";
  if (!motivoValido(motivo)) return NextResponse.json({ error: "Motivo inválido" }, { status: 400 });
  if (motivo === "OUTROS" && !texto) return NextResponse.json({ error: "Descreva o motivo" }, { status: 400 });

  const r = await prisma.entrega.updateMany({
    where: { id: params.id },
    data: { motivoAtraso: motivo, motivoAtrasoTexto: motivo === "OUTROS" ? texto : null },
  });
  if (!r.count) return NextResponse.json({ error: "Entrega não encontrada" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
