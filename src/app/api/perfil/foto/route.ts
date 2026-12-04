import { NextRequest, NextResponse } from "next/server";
import { requireApi } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { presignPut, objectExists } from "@/lib/r2";
import { chaveFotoPerfil } from "@/lib/foto-perfil";

// Foto do proprio usuario. Cada um so mexe na sua: o id vem da sessao, nunca
// do corpo. Uma chave fixa por usuario — a foto nova sobrescreve a antiga.

const MAX_SIZE = 5 * 1024 * 1024;
// So o que o navegador exibe direto em <img>: HEIC do iPhone nao abre no Chrome.
const MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);

// Passo 1: URL presignada para o navegador subir direto ao R2.
export async function POST(req: NextRequest) {
  const auth = await requireApi();
  if (!auth.ok) return auth.response;

  const { mimeType, size } = await req.json().catch(() => ({}));
  if (!MIMES.has(mimeType)) {
    return NextResponse.json({ error: "Use uma foto JPG, PNG ou WEBP" }, { status: 400 });
  }
  if (typeof size !== "number" || size > MAX_SIZE) {
    return NextResponse.json({ error: "A foto passa de 5MB" }, { status: 400 });
  }

  try {
    const uploadUrl = await presignPut(chaveFotoPerfil(auth.user.id), mimeType, 300);
    return NextResponse.json({ uploadUrl });
  } catch (e: any) {
    console.error("R2 presign foto perfil:", e);
    return NextResponse.json({ error: "Erro ao preparar o envio da foto" }, { status: 500 });
  }
}

// Passo 2: confirma que o arquivo chegou e aponta o perfil para ele. O ?v=
// muda a cada troca, para o navegador nao mostrar a foto antiga do cache.
export async function PUT() {
  const auth = await requireApi();
  if (!auth.ok) return auth.response;

  const userId = auth.user.id;
  if (!(await objectExists(chaveFotoPerfil(userId)))) {
    return NextResponse.json({ error: "A foto não chegou ao armazenamento" }, { status: 400 });
  }
  const image = `/api/perfil/foto/${userId}?v=${Date.now()}`;
  await prisma.user.update({ where: { id: userId }, data: { image } });
  return NextResponse.json({ image });
}
