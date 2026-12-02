import { NextResponse } from "next/server";
import { requireApi } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// Catalogo para o seletor de fornecedores do portal: cada emitente que ja tem
// NF no sistema, com a razao social mais usada e quantas NFs tem. O CNPJ vai
// so com digitos, igual ao que o portal compara (FornecedorAutorizado).
export async function GET() {
  const auth = await requireApi(["ADMIN"]);
  if (!auth.ok) return auth.response;

  const grupos = await prisma.notaFiscal.groupBy({
    by: ["emitenteCnpj", "emitenteRazao"],
    _count: { _all: true },
  });

  const porCnpj = new Map<string, { cnpj: string; razao: string; nfs: number; maior: number }>();
  for (const g of grupos) {
    const cnpj = String(g.emitenteCnpj || "").replace(/\D/g, "");
    if (cnpj.length !== 14) continue;
    const n = g._count._all;
    const atual = porCnpj.get(cnpj);
    if (!atual) porCnpj.set(cnpj, { cnpj, razao: (g.emitenteRazao || "").trim(), nfs: n, maior: n });
    else {
      atual.nfs += n;
      // a grafia da razao social mais frequente representa o CNPJ
      if (n > atual.maior) { atual.razao = (g.emitenteRazao || "").trim(); atual.maior = n; }
    }
  }

  const fornecedores = Array.from(porCnpj.values())
    .map(({ cnpj, razao, nfs }) => ({ cnpj, razao, nfs }))
    .sort((a, b) => a.razao.localeCompare(b.razao, "pt-BR") || a.cnpj.localeCompare(b.cnpj));

  return NextResponse.json({ fornecedores });
}
