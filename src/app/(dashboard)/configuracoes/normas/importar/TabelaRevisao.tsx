"use client";
import { useMemo, useState } from "react";
import { avaliarLinha, LinhaRevisao } from "@/lib/paletizacao/revisao";

export type LinhaTela = LinhaRevisao & { editada?: boolean };

const CONFIANCA: Record<string, string> = { ALTA: "text-emerald-400", MEDIA: "text-sky-400", BAIXA: "text-red-400" };
const ORIGEM: Record<string, string> = {
  MANUAL: "manual", PLANILHA_CODIGO: "planilha", PLANILHA_DESCRICAO: "planilha", CALCULADA_ALTURA: "calculada", CONFIRMADA: "conferente",
};

function fonteTexto(l: LinhaTela, fonteFinal: string | null) {
  if (fonteFinal === "CONFIRMADA") return "Confirmada";
  if (fonteFinal === "CALCULADA") return "Calculada (altura)";
  if (l.editada && !l.fonte) return "Manual";
  return l.fonte === "CODIGO" ? "Código" : l.fonte === "DESCRICAO" ? "Descrição" : "—";
}

function CampoNumero({ valor, onChange }: { valor: number | null; onChange: (v: number | null) => void }) {
  return (
    <input type="number" min={1} value={valor ?? ""} onChange={(e) => onChange(e.target.value ? Math.max(0, Math.floor(Number(e.target.value))) || null : null)}
      className="w-14 px-1.5 py-1 rounded text-center text-sm border" style={{ background: "var(--surface2)", borderColor: "var(--border)", color: "var(--text)" }} />
  );
}

export function TabelaRevisao({ linhas, setLinhas, alturaPaleteVazioCm, temCarga }: {
  linhas: LinhaTela[]; setLinhas: (l: LinhaTela[]) => void; alturaPaleteVazioCm: number; temCarga: boolean;
}) {
  const [soCarga, setSoCarga] = useState(temCarga);
  const [soRevisar, setSoRevisar] = useState(false);
  const [soMudam, setSoMudam] = useState(false);
  const [busca, setBusca] = useState("");

  const avaliadas = useMemo(() => linhas.map((l) => ({ l, a: avaliarLinha(l, alturaPaleteVazioCm) })), [linhas, alturaPaleteVazioCm]);
  const termo = busca.trim().toUpperCase();
  const visiveis = avaliadas.filter(({ l, a }) =>
    (!soCarga || l.naCarga) && (!soRevisar || a.revisar) && (!soMudam || a.muda) &&
    (!termo || l.codigo.toUpperCase().includes(termo) || l.descricao.toUpperCase().includes(termo)));

  const mudar = (codigo: string, f: (l: LinhaTela) => LinhaTela) => setLinhas(linhas.map((l) => (l.codigo === codigo ? f(l) : l)));
  const marcarVisiveis = (marcar: boolean) => {
    const alvo = new Set(visiveis.filter(({ a }) => !a.mantida && (!marcar || !a.revisar)).map(({ l }) => l.codigo));
    setLinhas(linhas.map((l) => (alvo.has(l.codigo) ? { ...l, marcada: marcar } : l)));
  };

  const totalRevisar = avaliadas.filter(({ a }) => a.revisar).length;
  const totalMarcadas = linhas.filter((l) => l.marcada).length;
  const totalMudam = avaliadas.filter(({ a }) => a.muda).length;
  const substituidas = avaliadas.filter(({ l, a }) => a.muda && l.marcada).length;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar código ou descrição..."
          className="px-3 py-1.5 rounded-lg border text-sm w-64" style={{ background: "var(--surface2)", borderColor: "var(--border)", color: "var(--text)" }} />
        {temCarga && (
          <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={soCarga} onChange={(e) => setSoCarga(e.target.checked)} /> Só itens da carga</label>
        )}
        <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={soRevisar} onChange={(e) => setSoRevisar(e.target.checked)} /> Só “Revisar” ({totalRevisar})</label>
        <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={soMudam} onChange={(e) => setSoMudam(e.target.checked)} /> Só as que mudam a norma atual ({totalMudam})</label>
        <span style={{ color: "var(--text3)" }}>{totalMarcadas} de {linhas.length} marcados · mostrando {visiveis.length}</span>
        {substituidas > 0 && <span className="font-semibold text-amber-400">{substituidas} marcados vão substituir a norma atual</span>}
        <button className="text-sky-400 hover:underline" onClick={() => marcarVisiveis(true)}>Marcar os que não precisam revisar</button>
        <button className="text-slate-400 hover:underline" onClick={() => marcarVisiveis(false)}>Desmarcar visíveis</button>
      </div>

      <div className="overflow-x-auto rounded-xl border" style={{ borderColor: "var(--border)" }}>
        <table className="w-full text-xs">
          <thead style={{ background: "var(--surface2)", color: "var(--text3)" }}>
            <tr className="text-left uppercase tracking-wider text-[10px]">
              <th className="p-2"></th>
              <th className="p-2">Código NF</th>
              <th className="p-2">Descrição</th>
              <th className="p-2">Casou com (planilha)</th>
              <th className="p-2 text-center">Lastro</th>
              <th className="p-2 text-center">Camadas</th>
              <th className="p-2 text-center">Total</th>
              <th className="p-2 text-center">Norma atual</th>
              <th className="p-2 text-center">Vai ficar</th>
              <th className="p-2">Fonte</th>
              <th className="p-2">Confiança</th>
              <th className="p-2">Status</th>
            </tr>
          </thead>
          <tbody>
            {visiveis.map(({ l, a }) => {
              const total = l.lastro && l.camadas ? l.lastro * l.camadas : null;
              const final = a.final;
              return (
                <tr key={l.codigo} className="border-t align-top" style={{ borderColor: "var(--border)", background: a.revisar ? "rgba(239,68,68,0.08)" : undefined }}>
                  <td className="p-2">
                    <input type="checkbox" checked={l.marcada} disabled={a.mantida} title={a.mantida ? "Confirmada pelo conferente — não é sobrescrita" : undefined}
                      onChange={(e) => mudar(l.codigo, (x) => ({ ...x, marcada: e.target.checked }))} />
                  </td>
                  <td className="p-2 font-mono whitespace-nowrap">{l.codigo}{l.naCarga && <span className="ml-1 text-[9px] px-1 rounded bg-orange-500/20 text-orange-300">carga</span>}</td>
                  <td className="p-2 min-w-[14rem]">{l.descricao}</td>
                  <td className="p-2 min-w-[12rem]" style={{ color: "var(--text3)" }}>
                    {l.descricaoPlanilha || "—"}
                    {l.origemPlanilha && <div className="text-[10px] opacity-70">{l.origemPlanilha}</div>}
                  </td>
                  <td className="p-2 text-center"><CampoNumero valor={l.lastro} onChange={(v) => mudar(l.codigo, (x) => ({ ...x, lastro: v, editada: true, marcada: true }))} /></td>
                  <td className="p-2 text-center"><CampoNumero valor={l.camadas} onChange={(v) => mudar(l.codigo, (x) => ({ ...x, camadas: v, editada: true, marcada: true }))} /></td>
                  <td className="p-2 text-center font-semibold">{total ?? "—"}</td>
                  <td className="p-2 text-center whitespace-nowrap">
                    {l.existente ? (
                      <div className={a.muda ? "text-amber-400 font-semibold line-through decoration-amber-500/60" : ""} style={a.muda ? undefined : { color: "var(--text3)" }}>
                        {l.existente.lastro} × {l.existente.camadas} = {l.existente.total}
                        <div className="text-[9px] font-normal no-underline opacity-80">{ORIGEM[l.existente.origem] || l.existente.origem}</div>
                      </div>
                    ) : <span style={{ color: "var(--text3)" }}>—</span>}
                  </td>
                  <td className={`p-2 text-center whitespace-nowrap ${a.muda ? "bg-amber-500/10" : ""}`}>
                    {final.status === "OK"
                      ? <span className={`font-bold ${a.muda ? "text-amber-300" : "text-emerald-400"}`}>{final.lastro} × {final.camadas} = {final.total}</span>
                      : final.status === "PENDENTE_CONFIRMACAO"
                        ? <span className="font-semibold text-amber-400">Pendente</span>
                        : <span className="text-red-400">Sem norma</span>}
                  </td>
                  <td className="p-2 whitespace-nowrap">{fonteTexto(l, final.fonte)}</td>
                  <td className={`p-2 font-semibold ${CONFIANCA[l.confianca]}`}>{l.confianca === "MEDIA" ? "MÉDIA" : l.confianca}</td>
                  <td className="p-2 min-w-[12rem]">
                    {a.revisar && <span className="font-bold text-red-400">Revisar</span>}
                    {!a.revisar && !a.mantida && <span className="text-emerald-400">OK</span>}
                    {a.motivos.map((m) => <div key={m} className="text-[10px]" style={{ color: "var(--text3)" }}>{m}</div>)}
                  </td>
                </tr>
              );
            })}
            {visiveis.length === 0 && (
              <tr><td colSpan={12} className="p-6 text-center" style={{ color: "var(--text3)" }}>Nenhum item com esses filtros.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
