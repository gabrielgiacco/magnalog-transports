"use client";
import { useCallback, useEffect, useState } from "react";
import { ChevronRight, RefreshCw } from "lucide-react";
import { GRUPOS_HOJE, type GrupoHoje } from "@/lib/portal-hoje";
import { Dica } from "@/app/(dashboard)/dashboard/estatisticas/Dica";
import { EXPLICA_PORTAL } from "./explicacoes";

const DICA_GRUPO: Record<GrupoHoje, string[]> = {
  EM_SEPARACAO: EXPLICA_PORTAL.EM_SEPARACAO,
  CARREGADO: EXPLICA_PORTAL.CARREGADO,
  EM_ROTA: EXPLICA_PORTAL.EM_ROTA,
  ENTREGUE: EXPLICA_PORTAL.ENTREGUE_HOJE,
  FINALIZADA: EXPLICA_PORTAL.FINALIZADA_HOJE,
};

// Quadro "Suas cargas hoje" acima da lista do portal. Clicar numa etapa abre
// as NFs dela; clicar na NF abre o mesmo detalhe da lista.
export function CargasHoje({ onAbrir }: { onAbrir: (nota: any) => void }) {
  const [notas, setNotas] = useState<any[]>([]);
  const [atualizadoEm, setAtualizadoEm] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [aberto, setAberto] = useState<GrupoHoje | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const res = await fetch("/api/portal/hoje", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setNotas(data.notas || []);
      setAtualizadoEm(data.atualizadoEm);
    } catch {
      // Sem o quadro o portal continua funcionando; a lista abaixo e a fonte completa.
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => { carregar(); }, [carregar]);

  const doGrupo = (id: GrupoHoje) => notas.filter((n) => n.grupo === id);
  const grupoAberto = GRUPOS_HOJE.find((g) => g.id === aberto);
  const hoje = new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const hora = atualizadoEm
    ? new Date(atualizadoEm).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" })
    : "";

  return (
    <section className="rounded-2xl p-4 sm:p-5 mb-6" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
      <div className="flex items-center justify-between gap-3 mb-3">
        <div>
          <div className="flex items-center gap-1.5 font-head text-base sm:text-lg font-bold">Suas cargas hoje <Dica texto={EXPLICA_PORTAL.hoje} /></div>
          <div className="text-[11px] font-mono" style={{ color: "var(--text3)" }}>{hoje}{hora && ` · atualizado às ${hora}`}</div>
        </div>
        <button type="button" onClick={carregar} disabled={carregando} aria-label="Atualizar"
          className="p-2 rounded-lg transition-all hover:opacity-70 disabled:opacity-50"
          style={{ background: "var(--surface2)", color: "var(--text2)", border: "1px solid var(--border)" }}>
          <RefreshCw size={14} className={carregando ? "animate-spin" : ""} />
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
        {GRUPOS_HOJE.map((g) => {
          const qtd = doGrupo(g.id).length;
          const ativo = aberto === g.id;
          return (
            <button key={g.id} type="button" onClick={() => setAberto(ativo ? null : g.id)} aria-expanded={ativo}
              className="text-left rounded-xl px-3 py-2.5 transition-all hover:opacity-90"
              style={{
                background: ativo ? `color-mix(in srgb, ${g.cor} 14%, var(--surface))` : "var(--surface2)",
                border: `1px solid ${ativo ? g.cor : "var(--border)"}`,
                opacity: qtd || ativo ? 1 : 0.55,
              }}>
              <div className="flex items-center gap-1 text-[10px] font-mono uppercase tracking-widest" style={{ color: "var(--text3)" }}>{g.rotulo} <Dica texto={DICA_GRUPO[g.id]} /></div>
              <div className="font-head text-2xl font-black" style={{ color: g.cor }}>{carregando && !atualizadoEm ? "…" : qtd}</div>
            </button>
          );
        })}
      </div>

      {grupoAberto && (
        <div className="mt-3 rounded-xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
          {doGrupo(grupoAberto.id).length === 0 ? (
            <p className="text-xs px-3 py-4" style={{ color: "var(--text3)" }}>{grupoAberto.vazio}</p>
          ) : (
            <ul className="max-h-[320px] overflow-y-auto">
              {doGrupo(grupoAberto.id).map((n) => (
                <li key={n.id} style={{ borderBottom: "1px solid var(--border)" }}>
                  <button type="button" onClick={() => onAbrir(n)}
                    className="w-full px-3 py-2 flex items-center gap-3 text-left hover:opacity-80">
                    <span className="font-mono text-xs font-bold w-[110px] shrink-0" style={{ color: "var(--accent)" }}>NF {n.numero}</span>
                    <span className="text-xs font-semibold flex-1 min-w-0 truncate" title={n.destinatarioRazao}>{n.destinatarioRazao}</span>
                    <span className="hidden sm:block text-xs w-[180px] shrink-0 truncate" style={{ color: "var(--text3)" }}>
                      {n.cidade}{n.uf ? ` - ${n.uf}` : ""}
                    </span>
                    <ChevronRight size={14} className="shrink-0" style={{ color: "var(--text3)" }} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
