import { NextRequest, NextResponse } from "next/server";
import { requireApi } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { TIPOS_CANHOTO } from "@/lib/canhoto-pendente";
import { ENTREGA_NAO_ARQUIVADA } from "@/lib/ocorrencia-baixa";
import { extrairNumeros, MAX_NFS, type LinhaPosicao } from "@/lib/posicao-notas";

export const dynamic = "force-dynamic";

const SELECT = {
  id: true, codigo: true, razaoSocial: true, volumeTotal: true, pesoTotal: true, status: true,
  dataChegada: true, dataAgendada: true, dataEntrega: true, dataDevolucaoFabrica: true,
  notas: { select: { numero: true, emitenteRazao: true }, orderBy: { numero: "asc" as const } },
  _count: { select: { anexos: { where: { tipo: { in: TIPOS_CANHOTO as any } } } } },
};

// Entrega sem NF cadastrada: o numero da nota so existe no codigo dela.
function numerosDe(e: any): string[] {
  return e.notas.length ? e.notas.map((n: any) => n.numero) : extrairNumeros(e.codigo);
}

function todosOsNumeros(entregas: any[]): Set<string> {
  return new Set(entregas.reduce<string[]>((t, e) => t.concat(numerosDe(e)), []));
}

/** ?nf=...&nf=... busca por numero da nota; ?id=... recarrega entregas ja na lista (rascunho). */
export async function GET(req: NextRequest) {
  const auth = await requireApi(["ADMIN", "FINANCEIRO", "OPERACIONAL"]);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const nfs = extrairNumeros(searchParams.getAll("nf").join(" "));
  const ids = searchParams.getAll("id").filter(Boolean);
  if (nfs.length > MAX_NFS || ids.length > MAX_NFS) {
    return NextResponse.json({ error: `Busque no máximo ${MAX_NFS} notas por vez` }, { status: 400 });
  }

  try {
    // A NF puxa a entrega inteira, com as outras notas que vao junto.
    const entregas: any[] = await prisma.entrega.findMany({
      where: { OR: [{ notas: { some: { numero: { in: nfs } } } }, { id: { in: ids } }] },
      select: SELECT,
    });

    const achados = todosOsNumeros(entregas);
    const faltam = nfs.filter((n) => !achados.has(n));
    if (faltam.length) {
      const candidatas: any[] = await prisma.entrega.findMany({
        where: {
          AND: [ENTREGA_NAO_ARQUIVADA, { notas: { none: {} } }, { OR: faltam.map((n) => ({ codigo: { contains: n } })) }],
        },
        select: SELECT,
      });
      entregas.push(...candidatas.filter((e) => numerosDe(e).some((n) => faltam.includes(n))));
    }

    // Mesma ordem em que as notas foram coladas (ou em que estavam na lista).
    const ordem = (e: any) => {
      const naLista = ids.indexOf(e.id);
      if (naLista >= 0) return naLista;
      return ids.length + Math.min(...numerosDe(e).map((n) => nfs.indexOf(n)).filter((i) => i >= 0));
    };
    entregas.sort((a, b) => ordem(a) - ordem(b));

    const linhas: LinhaPosicao[] = entregas.map((e) => ({
      id: e.id,
      nfs: e.notas.length ? numerosDe(e) : [e.codigo],
      fornecedores: Array.from(new Set<string>(e.notas.map((n: any) => (n.emitenteRazao || "").trim()).filter(Boolean))),
      cliente: e.razaoSocial,
      volumes: e.volumeTotal,
      peso: e.pesoTotal,
      status: e.status,
      dataChegada: e.dataChegada,
      dataAgendada: e.dataAgendada,
      dataEntrega: e.dataEntrega,
      dataDevolucaoFabrica: e.dataDevolucaoFabrica,
      temCanhoto: e._count.anexos > 0,
    }));

    const todos = todosOsNumeros(entregas);
    return NextResponse.json({ linhas, naoEncontradas: nfs.filter((n) => !todos.has(n)) });
  } catch (e: any) {
    console.error("[posicao-notas] erro ao buscar:", e);
    return NextResponse.json({ error: "Erro ao buscar as notas" }, { status: 500 });
  }
}
