import { NextResponse } from "next/server";
import { requireApi } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// Sugestao para o campo Conferente: usuarios com perfil CONFERENTE mais os
// nomes ja digitados nas NFs (conferente pode nao ter login). Um por nome,
// sem diferenciar maiuscula/minuscula.
export async function GET() {
  const auth = await requireApi();
  if (!auth.ok) return auth.response;

  const [usuarios, digitados] = await Promise.all([
    prisma.user.findMany({ where: { role: "CONFERENTE" }, select: { name: true } }),
    prisma.notaFiscal.findMany({
      where: { conferenteChegada: { not: null } },
      select: { conferenteChegada: true },
      distinct: ["conferenteChegada"],
    }),
  ]);

  const porNome = new Map<string, string>();
  for (const bruto of [...usuarios.map((u) => u.name), ...digitados.map((d) => d.conferenteChegada)]) {
    const nome = (bruto || "").trim().replace(/\s+/g, " ");
    if (nome && !porNome.has(nome.toLowerCase())) porNome.set(nome.toLowerCase(), nome);
  }

  return NextResponse.json({ conferentes: Array.from(porNome.values()).sort((a, b) => a.localeCompare(b, "pt-BR")) });
}
