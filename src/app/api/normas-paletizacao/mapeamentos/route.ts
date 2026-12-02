import { NextRequest, NextResponse } from "next/server";
import { requireApi } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// Layouts de planilha ja mapeados para o fornecedor.
export async function GET(req: NextRequest) {
  const auth = await requireApi();
  if (!auth.ok) return auth.response;
  const fornecedorCnpj = (req.nextUrl.searchParams.get("fornecedor") || "").replace(/\D/g, "");
  if (!fornecedorCnpj) return NextResponse.json({ mapeamentos: [] });
  const mapeamentos = await prisma.mapeamentoPlanilhaFornecedor.findMany({
    where: { fornecedorCnpj },
    select: { assinatura: true, nome: true, linhaCabecalho: true, colunas: true },
  });
  return NextResponse.json({ mapeamentos });
}
