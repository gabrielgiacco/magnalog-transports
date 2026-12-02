import { NextRequest, NextResponse } from "next/server";
import { requireApi } from "@/lib/api-auth";
import { digitos, montarPrevia, sanitizarLinha } from "@/lib/paletizacao/importacao";
import type { LinhaPlanilha } from "@/lib/paletizacao/planilha";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Casa as linhas da planilha (lidas no navegador) com os produtos do
// fornecedor e devolve a revisao. Nao grava nada.
export async function POST(req: NextRequest) {
  const auth = await requireApi(["ADMIN", "OPERACIONAL", "FINANCEIRO"]);
  if (!auth.ok) return auth.response;
  try {
    const body = await req.json();
    const fornecedorCnpj = digitos(body.fornecedorCnpj);
    const clienteCnpj = digitos(body.clienteCnpj);
    if (fornecedorCnpj.length !== 14 || clienteCnpj.length !== 14) {
      return NextResponse.json({ error: "Escolha fornecedor e cliente" }, { status: 400 });
    }
    if (!Array.isArray(body.linhas) || body.linhas.length > 20000) {
      return NextResponse.json({ error: "Planilha vazia ou grande demais" }, { status: 400 });
    }
    const linhas = body.linhas.map(sanitizarLinha).filter(Boolean) as LinhaPlanilha[];
    const previa = await montarPrevia({
      fornecedorCnpj, clienteCnpj, entregaId: typeof body.entregaId === "string" && body.entregaId ? body.entregaId : null, linhas,
    });
    return NextResponse.json(previa);
  } catch (e) {
    console.error("Erro na previa do import de normas:", e);
    return NextResponse.json({ error: "Erro ao casar a planilha" }, { status: 500 });
  }
}
