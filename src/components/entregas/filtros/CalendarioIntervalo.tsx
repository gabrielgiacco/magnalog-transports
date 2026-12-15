"use client";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  ATALHOS, atalhoDoIntervalo, diasDoMes, fecharIntervalo, hojeIso, periodoDoAtalho, type Intervalo,
} from "@/lib/periodo-filtro";

const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const SEMANA = ["D", "S", "T", "Q", "Q", "S", "S"];
const br = (iso: string) => (iso ? iso.split("-").reverse().join("/") : "…");

/**
 * Atalhos a esquerda (um clique aplica) e calendario do mes: primeiro clique
 * marca o inicio, o segundo o fim; "Aplicar" confirma.
 */
export function CalendarioIntervalo({ valor, onAplicar, onLimpar }: {
  valor: Intervalo;
  onAplicar: (i: Intervalo) => void;
  onLimpar: () => void;
}) {
  const hoje = hojeIso();
  const [rascunho, setRascunho] = useState<Intervalo>(valor);
  const [inicio, setInicio] = useState<string | null>(null);
  const base = valor.de || valor.ate || hoje;
  const [mes, setMes] = useState({ ano: Number(base.slice(0, 4)), mes0: Number(base.slice(5, 7)) - 1 });
  const atalho = atalhoDoIntervalo(valor, hoje);

  function andar(n: number) {
    const d = new Date(Date.UTC(mes.ano, mes.mes0 + n, 1));
    setMes({ ano: d.getUTCFullYear(), mes0: d.getUTCMonth() });
  }
  function clicar(dia: string) {
    if (!inicio) { setInicio(dia); setRascunho({ de: dia, ate: dia }); return; }
    setRascunho(fecharIntervalo(inicio, dia));
    setInicio(null);
  }

  return (
    <div className="flex flex-col sm:flex-row">
      <div className="flex sm:flex-col flex-wrap gap-1 p-2 sm:w-40 sm:border-r" style={{ borderColor: "var(--border)" }}>
        {ATALHOS.map((a) => (
          <button key={a.id} type="button" onClick={() => onAplicar(periodoDoAtalho(a.id, hoje))}
            className="text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors hover:bg-[var(--surface3)]"
            style={atalho === a.id ? { background: "rgba(61,123,240,.16)", color: "var(--accent)", fontWeight: 600 } : { color: "var(--text)" }}>
            {a.label}
          </button>
        ))}
      </div>
      <div className="p-3 w-full sm:w-[290px]">
        <div className="flex items-center justify-between mb-2">
          <button type="button" onClick={() => andar(-1)} aria-label="Mês anterior" className="p-1.5 rounded-lg hover:bg-[var(--surface3)]" style={{ color: "var(--text2)" }}><ChevronLeft size={15} /></button>
          <span className="text-sm font-semibold" style={{ color: "var(--text)" }}>{MESES[mes.mes0]} {mes.ano}</span>
          <button type="button" onClick={() => andar(1)} aria-label="Próximo mês" className="p-1.5 rounded-lg hover:bg-[var(--surface3)]" style={{ color: "var(--text2)" }}><ChevronRight size={15} /></button>
        </div>
        <div className="grid grid-cols-7 text-center gap-y-0.5">
          {SEMANA.map((d, k) => <span key={k} className="text-[10px] py-1" style={{ color: "var(--text3)" }}>{d}</span>)}
          {diasDoMes(mes.ano, mes.mes0).map((dia, k) => {
            if (!dia) return <span key={k} />;
            const ponta = dia === rascunho.de || dia === rascunho.ate;
            const dentro = !!rascunho.de && !!rascunho.ate && dia > rascunho.de && dia < rascunho.ate;
            return (
              <button key={k} type="button" onClick={() => clicar(dia)}
                className={`h-8 text-xs transition-colors ${dentro ? "" : "rounded-lg"} ${ponta || dentro ? "" : "hover:bg-[var(--surface3)]"}`}
                style={{
                  background: ponta ? "var(--accent)" : dentro ? "rgba(61,123,240,.16)" : undefined,
                  color: ponta ? "#fff" : dentro ? "var(--accent)" : "var(--text)",
                  fontWeight: ponta ? 600 : undefined,
                  boxShadow: dia === hoje && !ponta ? "inset 0 0 0 1px var(--accent)" : undefined,
                }}>
                {Number(dia.slice(8))}
              </button>
            );
          })}
        </div>
        <div className="flex items-center justify-between gap-2 mt-3 pt-3" style={{ borderTop: "1px solid var(--border)" }}>
          <span className="text-[11px] tabular-nums" style={{ color: "var(--text2)" }}>
            {inicio ? `${br(inicio)} → escolha o fim` : `${br(rascunho.de)} → ${br(rascunho.ate)}`}
          </span>
          <div className="flex gap-1.5">
            <button type="button" onClick={onLimpar} className="px-2.5 py-1.5 rounded-lg text-xs" style={{ border: "1px solid var(--border)", color: "var(--text)" }}>Limpar</button>
            <button type="button" disabled={!rascunho.de} onClick={() => onAplicar(rascunho)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white disabled:opacity-40" style={{ background: "var(--accent)" }}>Aplicar</button>
          </div>
        </div>
      </div>
    </div>
  );
}
