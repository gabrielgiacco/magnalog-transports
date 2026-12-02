import { NextRequest, NextResponse } from "next/server";
import { requireApi } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// CNPJs da mesma empresa (mesma raiz de 8 digitos) que ja receberam carga ou
// estao no cadastro de clientes. Serve para escolher para quais filiais a
// norma vai.
export async function GET(req: NextRequest) {
  const auth = await requireApi();
  if (!auth.ok) return auth.response;
  const cnpj = (req.nextUrl.searchParams.get("cnpj") || "").replace(/\D/g, "");
  if (cnpj.length !== 14) return NextResponse.json({ filiais: [] });
  const raiz = cnpj.slice(0, 8);

  const [entregas, clientes] = await Promise.all([
    prisma.entrega.findMany({ where: { cnpj: { startsWith: raiz } }, select: { cnpj: true, razaoSocial: true, cidade: true }, distinct: ["cnpj"] }),
    prisma.cliente.findMany({ where: { cnpj: { startsWith: raiz } }, select: { cnpj: true, razaoSocial: true } }),
  ]);

  // Entregas primeiro: trazem a cidade, que distingue uma filial da outra.
  const porCnpj = new Map<string, { cnpj: string; razaoSocial: string; cidade: string | null }>();
  const candidatos = [...entregas, ...clientes.map((c) => ({ ...c, cidade: null as string | null }))];
  for (const f of candidatos) {
    const c = (f.cnpj || "").replace(/\D/g, "");
    if (c.length === 14 && c.startsWith(raiz) && !porCnpj.has(c)) {
      porCnpj.set(c, { cnpj: c, razaoSocial: f.razaoSocial || "", cidade: f.cidade ?? null });
    }
  }
  const filiais = Array.from(porCnpj.values()).sort((a, b) => a.cnpj.localeCompare(b.cnpj));
  return NextResponse.json({ filiais });
}
