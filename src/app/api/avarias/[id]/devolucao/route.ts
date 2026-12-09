import { NextRequest, NextResponse } from "next/server";
import { requireApi } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { parseNotaFiscalXML } from "@/lib/xml-parser";
import { sincronizarPorNotaDevolucao } from "@/lib/deposito";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const auth = await requireApi();
    if (!auth.ok) return auth.response;

    const formData = await req.formData();
    const files = formData.getAll("files") as File[];

    if (!files.length) return NextResponse.json({ error: "Nenhum arquivo enviado" }, { status: 400 });

    // Verify avaria exists
    const avaria = await prisma.avaria.findUnique({ where: { id: params.id } });
    if (!avaria) return NextResponse.json({ error: "Avaria não encontrada" }, { status: 404 });

    const results = {
      importadas: 0, duplicadas: 0, erros: [] as { arquivo: string; erro: string }[],
      criadas: [] as { id: string; numero: string }[],
    };

    // Com produtos, o prejuízo vem deles; só sem produtos soma o valor das NFDs
    const produtosAvaria = await prisma.avariaProduto.findMany({ where: { avariaId: params.id }, select: { id: true } });
    const semProdutos = produtosAvaria.length === 0;
    // Um produto só: a NFD só pode ser dele, vincula sem perguntar
    const produtoUnico = produtosAvaria.length === 1 ? produtosAvaria[0].id : null;

    for (const file of files) {
      try {
        const xmlContent = await file.text();
        const nota = parseNotaFiscalXML(xmlContent);

        // Check duplicate
        const existing = await prisma.notaDevolucao.findUnique({
          where: { chaveAcesso: nota.chaveAcesso },
        });
        if (existing) {
          results.duplicadas++;
          continue;
        }

        const criada = await prisma.notaDevolucao.create({
          data: {
            ...(produtoUnico ? { vinculosProduto: { create: { avariaProdutoId: produtoUnico } } } : {}),
            avariaId: params.id,
            chaveAcesso: nota.chaveAcesso,
            numero: nota.numero,
            serie: nota.serie,
            emitenteCnpj: nota.emitenteCnpj,
            emitenteRazao: nota.emitenteRazao,
            destinatarioCnpj: nota.destinatarioCnpj,
            destinatarioRazao: nota.destinatarioRazao,
            dataEmissao: nota.dataEmissao,
            valorNota: nota.valorNota,
            xmlOriginal: xmlContent,
          },
        });
        if (semProdutos && nota.valorNota) {
          await prisma.avaria.update({
            where: { id: params.id },
            data: { valorPrejuizo: { increment: nota.valorNota } },
          });
        }
        results.importadas++;
        results.criadas.push({ id: criada.id, numero: criada.numero });
      } catch (err: any) {
        results.erros.push({ arquivo: file.name, erro: err.message });
      }
    }

    return NextResponse.json(results);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const auth = await requireApi();
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(req.url);
    const devolucaoId = searchParams.get("devolucaoId");
    if (!devolucaoId) return NextResponse.json({ error: "devolucaoId obrigatório" }, { status: 400 });

    // Só apaga devolução desta avaria: o id da URL e o da query precisam bater
    const nfd = await prisma.notaDevolucao.findFirst({
      where: { id: devolucaoId, avariaId: params.id },
      select: { avariaId: true, valorNota: true },
    });
    if (!nfd) return NextResponse.json({ error: "Devolução não encontrada" }, { status: 404 });

    await prisma.$transaction(async (tx) => {
      await tx.notaDevolucao.delete({ where: { id: devolucaoId } });
      // Com produtos, o prejuízo vem deles e não mexe; sem produtos, subtrai a NFD
      const produtos = await tx.avariaProduto.count({ where: { avariaId: nfd.avariaId } });
      if (produtos === 0) {
        const av = await tx.avaria.findUnique({ where: { id: nfd.avariaId }, select: { valorPrejuizo: true } });
        if (av) {
          const novo = Math.round(Math.max(0, av.valorPrejuizo - (nfd.valorNota || 0)) * 100) / 100;
          await tx.avaria.update({ where: { id: nfd.avariaId }, data: { valorPrejuizo: novo } });
        }
      }
    });
    return NextResponse.json({ ok: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// Troca o conjunto de produtos da avaria que esta NFD devolve.
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const auth = await requireApi();
    if (!auth.ok) return auth.response;

    const body = await req.json().catch(() => ({}));
    const devolucaoId = String(body.devolucaoId || "");
    const produtoIds: string[] = Array.isArray(body.produtoIds) ? Array.from(new Set(body.produtoIds.map(String))) : [];

    const nfd = devolucaoId
      ? await prisma.notaDevolucao.findFirst({ where: { id: devolucaoId, avariaId: params.id }, select: { id: true } })
      : null;
    if (!nfd) return NextResponse.json({ error: "Devolução não encontrada nesta avaria" }, { status: 404 });

    const validos = await prisma.avariaProduto.count({ where: { id: { in: produtoIds }, avariaId: params.id } });
    if (validos !== produtoIds.length) {
      return NextResponse.json({ error: "Produto não pertence a esta avaria" }, { status: 400 });
    }

    await prisma.$transaction([
      prisma.notaDevolucaoProduto.deleteMany({ where: { notaDevolucaoId: devolucaoId } }),
      prisma.notaDevolucaoProduto.createMany({
        data: produtoIds.map((avariaProdutoId) => ({ notaDevolucaoId: devolucaoId, avariaProdutoId })),
      }),
    ]);
    return NextResponse.json({ ok: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const auth = await requireApi();
    if (!auth.ok) return auth.response;

    const body = await req.json();
    const { devolucaoId, status, responsavel, observacoes } = body;

    if (!devolucaoId) return NextResponse.json({ error: "devolucaoId obrigatório" }, { status: 400 });

    const data: any = {};
    if (status) data.status = status;
    if (responsavel !== undefined) data.responsavel = responsavel;
    if (observacoes !== undefined) data.observacoes = observacoes;

    // Auto-set date fields based on status
    if (status === "DEVOLVIDO_CLIENTE") data.dataRetorno = new Date();
    if (status === "RETIRADO") data.dataRetirada = new Date();
    if (status === "DESCARTADO") data.dataDescarte = new Date();

    // Numa transação: o "Dar Saída" daqui também fecha (ou reabre, se voltar
    // para PENDENTE) o item de depósito ligado a esta NFD. Os dois têm de
    // andar juntos, senão a tela de Avarias e a do Depósito divergem.
    const devolucao = await prisma.$transaction(async (tx) => {
      const atualizada = await tx.notaDevolucao.update({
        where: { id: devolucaoId },
        data,
      });
      if (status) {
        await sincronizarPorNotaDevolucao(tx, devolucaoId, status, auth.user.id);
      }
      return atualizada;
    });

    return NextResponse.json(devolucao);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
