import { NextRequest, NextResponse } from "next/server";
import { requireApi } from "@/lib/api-auth";
import { CORTE_CANHOTO_PADRAO, dataValida, validarIntervalo, type Intervalo } from "@/lib/estatisticas/periodo";
import { visaoGeral } from "@/lib/estatisticas/visao-geral";
import { tempos } from "@/lib/estatisticas/tempos";
import { motoristas } from "@/lib/estatisticas/motoristas";
import { detalhe, ParametroInvalido } from "@/lib/estatisticas/detalhe";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

type Opcoes = { corteCanhoto: string; sp: URLSearchParams };
const SECOES: Record<string, (i: Intervalo, o: Opcoes) => Promise<unknown>> = {
  "visao-geral": (i) => visaoGeral(i),
  tempos: (i) => tempos(i),
  motoristas: (i, o) => motoristas(i, o.corteCanhoto),
  detalhe: (i, o) => detalhe(i, o.sp),
};

/** Tira todo campo de R$ (prefixo "valor") para quem nao e do financeiro. */
function semValores(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(semValores);
  if (v && typeof v === "object" && !(v instanceof Date)) {
    return Object.fromEntries(
      Object.entries(v).filter(([k]) => !k.startsWith("valor")).map(([k, x]) => [k, semValores(x)]),
    );
  }
  return v;
}

// Estatisticas por periodo. Mesmos papeis do Dashboard; R$ so ADMIN/FINANCEIRO.
export async function GET(req: NextRequest, { params }: { params: { secao: string } }) {
  const auth = await requireApi(["ADMIN", "FINANCEIRO", "OPERACIONAL"]);
  if (!auth.ok) return auth.response;

  const secao = SECOES[params.secao];
  if (!secao) return NextResponse.json({ error: "Seção desconhecida" }, { status: 404 });

  const sp = req.nextUrl.searchParams;
  const intervalo = validarIntervalo(sp.get("inicio"), sp.get("fim"));
  if (!intervalo) return NextResponse.json({ error: "Período inválido (até 2 anos, AAAA-MM-DD)" }, { status: 400 });
  const corte = sp.get("corteCanhoto");
  const corteCanhoto = dataValida(corte) ? corte : CORTE_CANHOTO_PADRAO;

  try {
    const dados = await secao(intervalo, { corteCanhoto, sp });
    const comValores = auth.user.role === "ADMIN" || auth.user.role === "FINANCEIRO";
    return NextResponse.json({ intervalo, comValores, ...(comValores ? dados : semValores(dados)) as object });
  } catch (e: any) {
    if (e instanceof ParametroInvalido) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error(`Erro em /api/estatisticas/${params.secao}:`, e);
    return NextResponse.json({ error: "Erro ao calcular estatísticas" }, { status: 500 });
  }
}
