import { NextRequest, NextResponse } from "next/server";
import { requireApi } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { registrarStatus } from "@/lib/status-historico";

// Simple event log for status changes — can be extended for webhooks/emails
export async function POST(req: NextRequest) {
  const auth = await requireApi();
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const { entregaId, statusAnterior, statusNovo, observacao } = body;

  if (!entregaId || !statusNovo) {
    return NextResponse.json({ error: "entregaId e statusNovo obrigatórios" }, { status: 400 });
  }

  // Update entrega status. Preserva dataEntrega existente; exige do chamador se estiver vazia.
  const data: any = { status: statusNovo };
  if (statusNovo === "FINALIZADO") data.statusCanhoto = "RECEBIDO";

  if (statusNovo === "ENTREGUE" || statusNovo === "FINALIZADO") {
    if (body.dataEntrega) {
      data.dataEntrega = new Date(body.dataEntrega);
    } else {
      const existente = await prisma.entrega.findUnique({
        where: { id: entregaId },
        select: { dataEntrega: true },
      });
      if (!existente?.dataEntrega) {
        return NextResponse.json(
          { error: "DATA_ENTREGA_OBRIGATORIA", message: "Informe a data em que a entrega foi realizada." },
          { status: 400 }
        );
      }
    }
  }

  const antes = await prisma.entrega.findUnique({ where: { id: entregaId }, select: { status: true } });
  const entrega = await prisma.entrega.update({
    where: { id: entregaId },
    data,
    include: { cliente: true, motorista: { select: { nome: true } } },
  });

  await registrarStatus(prisma, { entregaId, de: antes?.status, para: statusNovo }, "EQUIPE", auth.user.id);

  // Here you could send email/WhatsApp notifications
  // Example: await sendWhatsApp(entrega.cliente?.telefone, `Entrega ${entrega.codigo} - ${statusNovo}`)
  // Example: await sendEmail(entrega.cliente?.email, statusNovo, entrega)

  return NextResponse.json({
    ok: true,
    entrega: { id: entrega.id, codigo: entrega.codigo, status: entrega.status },
  });
}

export async function GET(req: NextRequest) {
  const auth = await requireApi();
  if (!auth.ok) return auth.response;

  // Return recent status changes from ocorrencias as event log
  const eventos = await prisma.ocorrencia.findMany({
    take: 50,
    orderBy: { createdAt: "desc" },
    include: {
      entrega: { select: { codigo: true, razaoSocial: true, status: true } },
    },
  });

  return NextResponse.json(eventos);
}
