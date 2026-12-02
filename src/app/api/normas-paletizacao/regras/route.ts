import { NextRequest, NextResponse } from "next/server";
import type { TipoRegraPalete } from "@prisma/client";
import { requireApi } from "@/lib/api-auth";
import { logFromRequest } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const TIPOS: TipoRegraPalete[] = ["NENHUMA", "ALTURA_MENOS_N", "ALTURA_MAX_CM"];
const digitos = (v: unknown) => String(v ?? "").replace(/\D/g, "");

// Regras de paletizacao por cliente (raiz do CNPJ) e a altura do palete vazio.
export async function GET() {
  const auth = await requireApi();
  if (!auth.ok) return auth.response;
  const [regras, config] = await Promise.all([
    prisma.regraPaletizacaoCliente.findMany({ orderBy: [{ clienteNome: "asc" }, { fornecedorCnpj: "asc" }] }),
    prisma.configuracaoEmpresa.findUnique({ where: { id: "default" }, select: { alturaPaleteVazioCm: true } }),
  ]);
  return NextResponse.json({ regras, alturaPaleteVazioCm: config?.alturaPaleteVazioCm ?? 15 });
}

export async function PUT(req: NextRequest) {
  const auth = await requireApi(["ADMIN"]);
  if (!auth.ok) return auth.response;
  const body = await req.json().catch(() => ({}));
  const user = { id: auth.user.id, email: auth.user.email, name: auth.user.nome, role: auth.user.role };

  if (body.alturaPaleteVazioCm !== undefined) {
    const cm = Number(body.alturaPaleteVazioCm);
    if (!Number.isInteger(cm) || cm < 5 || cm > 40) return NextResponse.json({ error: "Altura do palete vazio entre 5 e 40 cm" }, { status: 400 });
    await prisma.configuracaoEmpresa.upsert({ where: { id: "default" }, update: { alturaPaleteVazioCm: cm }, create: { id: "default", alturaPaleteVazioCm: cm } });
    await logFromRequest(req, "OUTRO", { user, recursoTipo: "configuracao", recursoDesc: "Altura do palete vazio", detalhes: { alturaPaleteVazioCm: cm } });
    return NextResponse.json({ ok: true });
  }

  const clienteCnpjRaiz = digitos(body.clienteCnpj || body.clienteCnpjRaiz).slice(0, 8);
  const fornecedorCnpj = digitos(body.fornecedorCnpj);
  const tipo = body.tipo as TipoRegraPalete;
  const n = body.n === null || body.n === undefined || body.n === "" ? null : Number(body.n);
  const alturaMaxCm = body.alturaMaxCm === null || body.alturaMaxCm === undefined || body.alturaMaxCm === "" ? null : Number(body.alturaMaxCm);

  if (clienteCnpjRaiz.length !== 8) return NextResponse.json({ error: "Escolha o cliente" }, { status: 400 });
  if (fornecedorCnpj && fornecedorCnpj.length !== 14) return NextResponse.json({ error: "CNPJ do fornecedor inválido" }, { status: 400 });
  if (!TIPOS.includes(tipo)) return NextResponse.json({ error: "Tipo de regra inválido" }, { status: 400 });
  if (tipo === "ALTURA_MENOS_N" && (!Number.isInteger(n) || n! < 1 || n! > 20)) {
    return NextResponse.json({ error: "Informe quantas camadas tirar (1 a 20)" }, { status: 400 });
  }
  if (tipo === "ALTURA_MAX_CM" && (!Number.isInteger(alturaMaxCm) || alturaMaxCm! < 50 || alturaMaxCm! > 300)) {
    return NextResponse.json({ error: "Informe a altura máxima em cm (50 a 300)" }, { status: 400 });
  }

  const dados = {
    clienteNome: body.clienteNome ? String(body.clienteNome).slice(0, 200) : null,
    tipo,
    n: tipo === "ALTURA_MENOS_N" ? n : null,
    alturaMaxCm: tipo === "ALTURA_MAX_CM" ? alturaMaxCm : null,
  };
  const regra = await prisma.regraPaletizacaoCliente.upsert({
    where: { clienteCnpjRaiz_fornecedorCnpj: { clienteCnpjRaiz, fornecedorCnpj } },
    update: dados,
    create: { clienteCnpjRaiz, fornecedorCnpj, ...dados },
  });
  await logFromRequest(req, "OUTRO", { user, recursoTipo: "regra-paletizacao", recursoId: regra.id, recursoDesc: `Regra de paletização ${dados.clienteNome || clienteCnpjRaiz}`, detalhes: regra });
  return NextResponse.json({ regra });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireApi(["ADMIN"]);
  if (!auth.ok) return auth.response;
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "ID obrigatório" }, { status: 400 });
  const regra = await prisma.regraPaletizacaoCliente.delete({ where: { id } }).catch(() => null);
  if (!regra) return NextResponse.json({ error: "Regra não encontrada" }, { status: 404 });
  await logFromRequest(req, "OUTRO", {
    user: { id: auth.user.id, email: auth.user.email, name: auth.user.nome, role: auth.user.role },
    recursoTipo: "regra-paletizacao", recursoId: id, recursoDesc: `Regra removida ${regra.clienteNome || regra.clienteCnpjRaiz}`, detalhes: regra,
  });
  return NextResponse.json({ ok: true });
}
