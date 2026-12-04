import { NextResponse } from "next/server";
import { requireApi } from "@/lib/api-auth";
import { presignGet } from "@/lib/r2";
import { chaveFotoPerfil } from "@/lib/foto-perfil";

// Endereco estavel da foto de perfil (o que fica gravado em User.image): a URL
// presignada do R2 expira, entao cada leitura gera uma nova e redireciona.
// Qualquer usuario interno ve a foto dos colegas (ex.: tela de Usuarios).
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireApi();
  if (!auth.ok) return auth.response;

  const url = await presignGet(chaveFotoPerfil(params.id), 3600);
  const res = NextResponse.redirect(url, 302);
  // Menor que a validade da URL presignada (1h), para o cache nunca apontar
  // para uma assinatura vencida.
  res.headers.set("Cache-Control", "private, max-age=3000");
  return res;
}
