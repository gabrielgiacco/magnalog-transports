import { NextRequest, NextResponse } from "next/server";
import { requireApi } from "@/lib/api-auth";
import { logFromRequest } from "@/lib/audit";
import { digitos, gravarImportacao, ItemGravar, Mapeamento, sanitizarItem } from "@/lib/paletizacao/importacao";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function sanitizarMapeamento(x: any): Mapeamento | null {
  const assinatura = String(x?.assinatura ?? "").slice(0, 2000);
  if (!assinatura || !x?.colunas || typeof x.colunas !== "object") return null;
  const colunas: Record<string, number> = {};
  for (const k of Object.keys(x.colunas)) {
    const v = x.colunas[k];
    if (Number.isInteger(v) && v >= 0 && v < 500) colunas[k] = v;
  }
  return { assinatura, nome: x.nome ? String(x.nome).slice(0, 120) : null, linhaCabecalho: Number.isInteger(x.linhaCabecalho) ? x.linhaCabecalho : 0, colunas };
}

// Grava o que o dono aprovou na revisao: base no produto, norma final em
// cada CNPJ alvo (pulando as confirmadas pelo conferente) e o layout da planilha.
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
    const itens = (Array.isArray(body.itens) ? body.itens : []).slice(0, 5000).map(sanitizarItem).filter(Boolean) as ItemGravar[];
    if (itens.length === 0) return NextResponse.json({ error: "Nenhum item marcado com lastro e camadas" }, { status: 400 });
    const mapeamentos = (Array.isArray(body.mapeamentos) ? body.mapeamentos : []).slice(0, 50).map(sanitizarMapeamento).filter(Boolean) as Mapeamento[];
    const cnpjsAlvo = Array.isArray(body.cnpjsAlvo) ? body.cnpjsAlvo.slice(0, 50).map(String) : [];

    const resultado = await gravarImportacao({ fornecedorCnpj, clienteCnpj, cnpjsAlvo, itens, mapeamentos });

    await logFromRequest(req, "NORMA_IMPORTADA", {
      user: { id: auth.user.id, email: auth.user.email, name: auth.user.nome, role: auth.user.role },
      recursoTipo: "norma-paletizacao",
      recursoId: fornecedorCnpj,
      recursoDesc: `Fornecedor ${fornecedorCnpj} → ${resultado.alvos.join(", ")}`,
      detalhes: {
        ...resultado,
        planilhas: Array.isArray(body.planilhas) ? body.planilhas.slice(0, 20).map((p: unknown) => String(p).slice(0, 200)) : [],
        entregaId: typeof body.entregaId === "string" ? body.entregaId : null,
      },
    });
    return NextResponse.json(resultado);
  } catch (e) {
    console.error("Erro ao gravar import de normas:", e);
    return NextResponse.json({ error: "Erro ao gravar as normas" }, { status: 500 });
  }
}
