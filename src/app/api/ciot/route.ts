import { NextRequest, NextResponse } from "next/server";
import { requireApi } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { logFromRequest } from "@/lib/audit";
import { parseCTeXML } from "@/lib/cte-parser";
import { consolidarCtes, checklistCiot, cteParaCiot, type CteCiot, type DadosContratacao } from "@/lib/ciot/operacao";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const PAPEIS = ["ADMIN", "FINANCEIRO", "OPERACIONAL"] as const;
const MAX_CTES = 200;

export async function GET(req: NextRequest) {
  const auth = await requireApi([...PAPEIS]);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");
  const q = (searchParams.get("q") || "").trim();

  const where: any = {};
  if (status) where.status = status;
  if (q) {
    where.OR = [
      { numeroCiot: { contains: q.replace(/\D/g, "") || q } },
      { motoristaNome: { contains: q, mode: "insensitive" } },
      { contratadoNome: { contains: q, mode: "insensitive" } },
      { placaTracao: { contains: q.toUpperCase() } },
      { ctes: { some: { OR: [{ numero: q }, { chaveCte: q }] } } },
    ];
  }

  const operacoes = await prisma.operacaoCiot.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { ctes: { select: { numero: true, chaveCte: true, destinoNome: true } } },
  });
  return NextResponse.json({ operacoes });
}

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
};
const texto = (v: unknown) => String(v ?? "").trim();

function lerDados(raw: any): DadosContratacao {
  return {
    contratadoDoc: texto(raw?.contratadoDoc).replace(/\D/g, ""),
    contratadoNome: texto(raw?.contratadoNome),
    rntrc: texto(raw?.rntrc).replace(/\D/g, ""),
    motoristaNome: texto(raw?.motoristaNome),
    motoristaCpf: texto(raw?.motoristaCpf).replace(/\D/g, ""),
    placaTracao: texto(raw?.placaTracao).toUpperCase().replace(/[^A-Z0-9]/g, ""),
    placasReboque: (Array.isArray(raw?.placasReboque) ? raw.placasReboque : [])
      .map((p: unknown) => texto(p).toUpperCase().replace(/[^A-Z0-9]/g, ""))
      .filter(Boolean)
      .slice(0, 3),
    valorFrete: num(raw?.valorFrete),
    valorPedagio: num(raw?.valorPedagio),
    adiantamento: num(raw?.adiantamento),
  };
}

/**
 * Cria a operacao (status RASCUNHO = aguardando o numero do CIOT).
 * Recebe os proprios XMLs: o servidor rele e consolida, sem confiar no
 * resumo calculado no navegador.
 */
export async function POST(req: NextRequest) {
  const auth = await requireApi([...PAPEIS]);
  if (!auth.ok) return auth.response;

  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Envie os XMLs e os dados da contratação" }, { status: 400 });
  const files = form.getAll("files").filter((f): f is File => typeof f !== "string");
  if (!files.length) return NextResponse.json({ error: "Nenhum CT-e enviado" }, { status: 400 });
  if (files.length > MAX_CTES) return NextResponse.json({ error: `Máximo de ${MAX_CTES} CT-es por CIOT` }, { status: 400 });

  let dadosRaw: any;
  try {
    dadosRaw = JSON.parse(String(form.get("dados") || "{}"));
  } catch {
    return NextResponse.json({ error: "Dados da contratação inválidos" }, { status: 400 });
  }
  const dados = lerDados(dadosRaw);

  const lidos: CteCiot[] = [];
  const erros: string[] = [];
  for (const f of files) {
    try {
      lidos.push(cteParaCiot(parseCTeXML(await f.text())));
    } catch (e: any) {
      erros.push(`${f.name}: ${e?.message || "XML inválido"}`);
    }
  }
  if (erros.length) return NextResponse.json({ error: "Há XML que não é CT-e válido", erros }, { status: 400 });

  const consolidado = consolidarCtes(lidos);
  const { pendencias } = checklistCiot(consolidado, dados);
  if (pendencias.length) return NextResponse.json({ error: "Faltam dados para o CIOT", pendencias }, { status: 400 });

  // Um CT-e so pode estar em uma operacao ativa
  const emUso = await prisma.operacaoCiotCte.findMany({
    where: { chaveCte: { in: consolidado.ctes.map((c) => c.chave) }, operacao: { status: { not: "CANCELADO" } } },
    select: { numero: true, operacao: { select: { numeroCiot: true, status: true } } },
  });
  if (emUso.length) {
    const lista = emUso.map((u) => `CT-e ${u.numero} (${u.operacao.numeroCiot ? `CIOT ${u.operacao.numeroCiot}` : "rascunho"})`);
    return NextResponse.json({ error: `CT-e já está em outro CIOT: ${lista.join(", ")}` }, { status: 409 });
  }

  const motoristaId = texto(form.get("motoristaId")) || null;
  const veiculoId = texto(form.get("veiculoId")) || null;
  const u = auth.session.user as any;

  const operacao = await prisma.operacaoCiot.create({
    data: {
      emitenteCnpj: consolidado.emitentes[0],
      motoristaId,
      veiculoId,
      motoristaNome: dados.motoristaNome,
      motoristaCpf: dados.motoristaCpf,
      placaTracao: dados.placaTracao,
      placasReboque: dados.placasReboque,
      contratadoDoc: dados.contratadoDoc,
      contratadoNome: dados.contratadoNome,
      rntrc: dados.rntrc,
      valorFrete: dados.valorFrete,
      valorPedagio: dados.valorPedagio,
      adiantamento: dados.adiantamento,
      pesoKg: consolidado.pesoKg,
      valorCarga: consolidado.valorCarga,
      viagens: consolidado.viagens as any,
      criadoPorId: u?.id || null,
      ctes: {
        create: consolidado.ctes.map((c) => ({
          chaveCte: c.chave,
          numero: c.numero,
          valorFrete: c.valorFrete,
          valorCarga: c.valorCarga,
          pesoKg: c.pesoKg,
          origemIbge: c.origem.ibge,
          origemNome: `${c.origem.nome}/${c.origem.uf}`,
          destinoIbge: c.destino.ibge,
          destinoNome: `${c.destino.nome}/${c.destino.uf}`,
          destinatario: c.destinatarioNome || null,
        })),
      },
    },
  });

  await logFromRequest(req, "OUTRO", {
    user: { id: u?.id, email: u?.email, name: u?.name, role: u?.role },
    recursoTipo: "ciot",
    recursoId: operacao.id,
    recursoDesc: `CIOT rascunho · ${dados.motoristaNome} · ${consolidado.ctes.length} CT-e`,
    detalhes: { acao: "ciot-criado", ctes: consolidado.ctes.length, valorFrete: dados.valorFrete },
  });

  return NextResponse.json({ operacao }, { status: 201 });
}
