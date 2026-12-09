import { NextRequest, NextResponse } from "next/server";
import { requireApi } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { normalizarTelefoneBR } from "@/lib/telefone";
import { logFromRequest } from "@/lib/audit";

export async function GET(req: NextRequest) {
  const auth = await requireApi();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const ativo = searchParams.get("ativo");

  const motoristas = await prisma.motorista.findMany({
    where: ativo !== null ? { ativo: ativo === "true" } : {},
    orderBy: { nome: "asc" },
    include: {
      _count: { select: { entregas: true, rotas: true } },
    },
  });

  return NextResponse.json(motoristas);
}

export async function POST(req: NextRequest) {
  const auth = await requireApi();
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const motorista = await prisma.motorista.create({
    data: {
      nome: body.nome,
      cpf: body.cpf || null,
      cnh: body.cnh || null,
      categoriaCnh: body.categoriaCnh || null,
      telefone: body.telefone || null,
      telefoneNorm: normalizarTelefoneBR(body.telefone),
      pix: body.pix || null,
      tipo: body.tipo || "TERCEIRO",
      valorDiaria: body.valorDiaria ? parseFloat(body.valorDiaria) : null,
    },
  });

  return NextResponse.json(motorista, { status: 201 });
}

// Campos que a tela de Frota envia no PUT. Lista explícita: o body não é gravado
// inteiro, então telefoneNorm (derivado), ativo e afins não entram por aqui.
const CAMPOS_EDITAVEIS = ["nome", "cpf", "cnh", "categoriaCnh", "telefone", "pix", "tipo", "valorDiaria"] as const;

// Dados que, mudando, precisam de trilha: para onde vai o pagamento do motorista.
const CAMPOS_AUDITADOS = ["cpf", "pix"] as const;

export async function PUT(req: NextRequest) {
  const auth = await requireApi();
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const { id } = body;

  const data: Record<string, any> = {};
  for (const campo of CAMPOS_EDITAVEIS) {
    if (campo in body) data[campo] = body[campo];
  }

  Object.keys(data).forEach((key) => {
    if (data[key] === "") {
      data[key] = null;
    }
  });

  if (data.valorDiaria !== undefined && data.valorDiaria !== null) {
    data.valorDiaria = parseFloat(data.valorDiaria);
  }

  // telefoneNorm é derivado, nunca informado: só o telefone digitado manda, e
  // o campo nunca entra em `data` (ver CAMPOS_EDITAVEIS).
  if (data.telefone !== undefined) {
    data.telefoneNorm = normalizarTelefoneBR(data.telefone);
  }

  const anterior = await prisma.motorista.findUnique({
    where: { id },
    select: { cpf: true, pix: true },
  });
  if (!anterior) return NextResponse.json({ error: "Motorista não encontrado" }, { status: 404 });

  const motorista = await prisma.motorista.update({ where: { id }, data });

  const mudancas: Record<string, { antes: string | null; depois: string | null }> = {};
  for (const campo of CAMPOS_AUDITADOS) {
    if (campo in data && (anterior[campo] ?? null) !== (motorista[campo] ?? null)) {
      mudancas[campo] = { antes: anterior[campo] ?? null, depois: motorista[campo] ?? null };
    }
  }
  if (Object.keys(mudancas).length) {
    await logFromRequest(req, "OUTRO", {
      user: { id: auth.user.id, email: auth.user.email, name: auth.user.nome, role: auth.user.role },
      recursoTipo: "motorista",
      recursoId: motorista.id,
      recursoDesc: motorista.nome,
      detalhes: { acao: "MOTORISTA_DADOS_PAGAMENTO_ALTERADOS", mudancas },
    });
  }

  return NextResponse.json(motorista);
}
