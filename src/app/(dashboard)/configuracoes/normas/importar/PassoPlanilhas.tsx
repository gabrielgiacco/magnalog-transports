"use client";
import { useRef } from "react";
import * as XLSX from "xlsx";
import toast from "react-hot-toast";
import { FileSpreadsheet, CheckCircle2, AlertTriangle, Trash2 } from "lucide-react";
import { acharLinhaCabecalho, mapaCompleto, sugerirMapa } from "@/lib/paletizacao/mapeamento";
import { assinaturaCabecalho, lerLinhas, LinhaPlanilha, MapaColunas } from "@/lib/paletizacao/planilha";

export type MapeamentoSalvo = { assinatura: string; nome: string | null; linhaCabecalho: number; colunas: Partial<MapaColunas> };

/** Uma aba de uma planilha enviada, com o mapeamento de colunas dela. */
export type Aba = {
  id: string;
  arquivo: string;
  aba: string;
  matriz: unknown[][];
  linhaCabecalho: number; // 0-based
  mapa: Partial<MapaColunas>;
  assinatura: string;
  salvo: boolean; // layout ja conhecido deste fornecedor
  usar: boolean;
};

const CAMPOS: { campo: keyof MapaColunas; rotulo: string }[] = [
  { campo: "codigo", rotulo: "Código (CODFAB)" },
  { campo: "descricao", rotulo: "Descrição *" },
  { campo: "lastro", rotulo: "Lastro (cx/camada)" },
  { campo: "camadas", rotulo: "Camadas (altura)" },
  { campo: "total", rotulo: "Total cx/palete" },
  { campo: "caixaAltura", rotulo: "Caixa: altura cm" },
  { campo: "caixaLargura", rotulo: "Caixa: largura cm" },
  { campo: "caixaComprimento", rotulo: "Caixa: compr. cm" },
];

const LIMITE_LINHAS = 20000;

function prepararAba(arquivo: string, aba: string, matriz: unknown[][], salvos: MapeamentoSalvo[]): Aba {
  // Layout conhecido: procura nas primeiras linhas um cabecalho com a assinatura salva.
  for (let i = 0; i < Math.min(20, matriz.length); i++) {
    const assinatura = assinaturaCabecalho(matriz[i] || []);
    const salvo = assinatura && salvos.find((s) => s.assinatura === assinatura);
    if (salvo) {
      return { id: `${arquivo}|${aba}`, arquivo, aba, matriz, linhaCabecalho: i, mapa: salvo.colunas, assinatura, salvo: true, usar: mapaCompleto(salvo.colunas) };
    }
  }
  const cab = Math.max(0, acharLinhaCabecalho(matriz));
  const mapa = sugerirMapa(matriz[cab] || []);
  return { id: `${arquivo}|${aba}`, arquivo, aba, matriz, linhaCabecalho: cab, mapa, assinatura: assinaturaCabecalho(matriz[cab] || []), salvo: false, usar: mapaCompleto(mapa) };
}

export async function lerArquivo(file: File, salvos: MapeamentoSalvo[]): Promise<Aba[]> {
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
  return wb.SheetNames.map((nome) => {
    const matriz = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[nome], { header: 1, defval: null, raw: true, blankrows: true }).slice(0, LIMITE_LINHAS);
    return prepararAba(file.name, nome, matriz, salvos);
  }).filter((a) => a.matriz.length > 1);
}

/** Linhas de todas as abas marcadas, prontas para a previa. */
export function linhasDasAbas(abas: Aba[]): LinhaPlanilha[] {
  return abas.filter((a) => a.usar && mapaCompleto(a.mapa))
    .flatMap((a) => lerLinhas(a.matriz, a.mapa as MapaColunas, a.linhaCabecalho, `${a.arquivo} · ${a.aba}`));
}

export function PassoPlanilhas({ abas, setAbas, salvos }: { abas: Aba[]; setAbas: (a: Aba[]) => void; salvos: MapeamentoSalvo[] }) {
  const input = useRef<HTMLInputElement>(null);

  const adicionar = async (files: FileList | null) => {
    if (!files?.length) return;
    try {
      const novas: Aba[] = [];
      for (const f of Array.from(files)) novas.push(...await lerArquivo(f, salvos));
      const ids = new Set(abas.map((a) => a.id));
      setAbas([...abas, ...novas.filter((a) => !ids.has(a.id))]);
      if (novas.length === 0) toast.error("Nenhuma aba com dados nessa planilha");
    } catch {
      toast.error("Não consegui ler o arquivo. Envie .xlsx ou .xls");
    } finally {
      if (input.current) input.current.value = "";
    }
  };

  const mudar = (id: string, f: (a: Aba) => Aba) => setAbas(abas.map((a) => (a.id === id ? f(a) : a)));

  const trocarCabecalho = (a: Aba, linha: number) => {
    const cab = a.matriz[linha] || [];
    const mapa = sugerirMapa(cab);
    return { ...a, linhaCabecalho: linha, mapa, assinatura: assinaturaCabecalho(cab), salvo: false, usar: mapaCompleto(mapa) };
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-dashed p-5 text-center cursor-pointer hover:bg-slate-800/30 transition-colors"
        style={{ borderColor: "var(--border)" }} onClick={() => input.current?.click()}>
        <FileSpreadsheet size={28} className="mx-auto mb-2 text-emerald-400" />
        <div className="text-sm font-semibold">Clique para escolher as planilhas de norma do fornecedor</div>
        <div className="text-xs mt-1" style={{ color: "var(--text3)" }}>.xlsx ou .xls · pode mandar várias · cada aba é lida separadamente</div>
        <input ref={input} type="file" accept=".xlsx,.xls" multiple className="hidden" onChange={(e) => adicionar(e.target.files)} />
      </div>

      {abas.map((a) => {
        const cab = a.matriz[a.linhaCabecalho] || [];
        const completo = mapaCompleto(a.mapa);
        const qtd = completo ? lerLinhas(a.matriz, a.mapa as MapaColunas, a.linhaCabecalho, "").length : 0;
        return (
          <div key={a.id} className="rounded-xl border p-4 space-y-3" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
                <input type="checkbox" checked={a.usar} disabled={!completo} onChange={(e) => mudar(a.id, (x) => ({ ...x, usar: e.target.checked }))} />
                {a.arquivo} · <span className="text-orange-400">{a.aba}</span>
              </label>
              {a.salvo
                ? <span className="text-[11px] flex items-center gap-1 text-emerald-400"><CheckCircle2 size={13} /> layout já conhecido</span>
                : completo
                  ? <span className="text-[11px] text-sky-400">colunas sugeridas — confira</span>
                  : <span className="text-[11px] flex items-center gap-1 text-amber-400"><AlertTriangle size={13} /> falta mapear descrição e lastro×camadas ou total</span>}
              <span className="text-[11px]" style={{ color: "var(--text3)" }}>{qtd} linhas</span>
              <button className="ml-auto text-red-400 hover:text-red-300" title="Tirar esta aba" onClick={() => setAbas(abas.filter((x) => x.id !== a.id))}>
                <Trash2 size={15} />
              </button>
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <label className="text-[11px] flex flex-col gap-1" style={{ color: "var(--text3)" }}>
                Cabeçalho na linha
                <input type="number" min={1} max={Math.min(30, a.matriz.length)} value={a.linhaCabecalho + 1}
                  className="w-20 px-2 py-1.5 rounded-lg text-sm border" style={{ background: "var(--surface2)", borderColor: "var(--border)", color: "var(--text)" }}
                  onChange={(e) => {
                    const n = Number(e.target.value) - 1;
                    if (n >= 0 && n < a.matriz.length) mudar(a.id, (x) => trocarCabecalho(x, n));
                  }} />
              </label>
              {CAMPOS.map(({ campo, rotulo }) => (
                <label key={campo} className="text-[11px] flex flex-col gap-1 min-w-[9rem]" style={{ color: "var(--text3)" }}>
                  {rotulo}
                  <select value={a.mapa[campo] ?? ""} className="px-2 py-1.5 rounded-lg text-xs border"
                    style={{ background: "var(--surface2)", borderColor: "var(--border)", color: "var(--text)" }}
                    onChange={(e) => mudar(a.id, (x) => {
                      const mapa = { ...x.mapa, [campo]: e.target.value === "" ? undefined : Number(e.target.value) };
                      return { ...x, mapa, salvo: false, usar: mapaCompleto(mapa) };
                    })}>
                    <option value="">—</option>
                    {cab.map((h, i) => (
                      <option key={i} value={i}>{String(h ?? "").trim() || `coluna ${i + 1}`}</option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
