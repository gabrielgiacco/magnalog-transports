"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Calendar, CheckCircle2, Plus, X } from "lucide-react";
import { CalendarioIntervalo } from "./CalendarioIntervalo";
import { hojeIso, rotuloIntervalo, type Intervalo } from "@/lib/periodo-filtro";

export interface FiltroCampo { id: string; field: string; value: string }
interface Opcao { value: string; label: string; placeholder?: string; type?: string }

type Aberto =
  | { tipo: "menu" }
  | { tipo: "agendada" | "entregue" }
  | { tipo: "campo"; id?: string; field: string; value: string }
  | null;

const VAZIO: Intervalo = { de: "", ate: "" };
const AZUL = { border: "1px solid var(--accent)", background: "rgba(61,123,240,.14)" };
const NEUTRO = { border: "1px solid var(--border)", background: "var(--surface2)" };

function Pilula({ icone, rotulo, valor, azul, onAbrir, onRemover }: {
  icone?: ReactNode; rotulo: string; valor: string; azul?: boolean; onAbrir: () => void; onRemover: () => void;
}) {
  return (
    <span className="inline-flex items-center rounded-full text-xs max-w-full" style={azul ? AZUL : NEUTRO}>
      <button type="button" onClick={onAbrir} className="inline-flex items-center gap-1.5 pl-3 pr-1 py-1.5 min-w-0">
        {icone}
        <span style={{ color: azul ? "var(--accent)" : "var(--text2)" }}>{rotulo}</span>
        <span className="font-semibold truncate" style={{ color: "var(--text)" }}>{valor}</span>
      </button>
      <button type="button" onClick={onRemover} aria-label={`Remover filtro ${rotulo}`}
        className="p-1.5 mr-0.5 rounded-full hover:bg-[var(--surface3)]" style={{ color: azul ? "var(--accent)" : "var(--text3)" }}>
        <X size={12} />
      </button>
    </span>
  );
}

/**
 * Filtros da lista de entregas como pilulas removiveis. Datas (agendada e
 * entregue, esta em azul) abrem o calendario; os demais campos, um editor
 * de texto ou status. "+ Adicionar filtro" lista tudo.
 */
export function BarraFiltros({ agendada, entregue, campos, opcoes, status, onAgendada, onEntregue, onSalvarCampo, onRemoverCampo, onLimparTudo }: {
  agendada: Intervalo;
  entregue: Intervalo;
  campos: FiltroCampo[];
  opcoes: Opcao[];
  status: { value: string; label: string }[];
  onAgendada: (i: Intervalo) => void;
  onEntregue: (i: Intervalo) => void;
  onSalvarCampo: (f: { id?: string; field: string; value: string }) => void;
  onRemoverCampo: (id: string) => void;
  onLimparTudo: () => void;
}) {
  const [aberto, setAberto] = useState<Aberto>(null);
  const ref = useRef<HTMLDivElement>(null);
  const hoje = hojeIso();
  const temAgendada = !!(agendada.de || agendada.ate);
  const temEntregue = !!(entregue.de || entregue.ate);
  const algum = temAgendada || temEntregue || campos.length > 0;

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setAberto(null); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setAberto(null); };
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", fora); document.removeEventListener("keydown", esc); };
  }, [aberto]);

  const opcao = (field: string) => opcoes.find((o) => o.value === field);

  function salvarCampo() {
    if (aberto?.tipo !== "campo") return;
    const value = aberto.value.trim();
    if (!value) { if (aberto.id) onRemoverCampo(aberto.id); }
    else onSalvarCampo({ id: aberto.id, field: aberto.field, value });
    setAberto(null);
  }

  return (
    <div ref={ref} className="relative flex flex-wrap items-center justify-end gap-2">
      {temAgendada && (
        <Pilula icone={<Calendar size={12} style={{ color: "var(--text3)" }} />} rotulo="Agendada" valor={rotuloIntervalo(agendada, hoje)}
          onAbrir={() => setAberto({ tipo: "agendada" })} onRemover={() => onAgendada(VAZIO)} />
      )}
      {temEntregue && (
        <Pilula azul icone={<CheckCircle2 size={12} style={{ color: "var(--accent)" }} />} rotulo="Entregue" valor={rotuloIntervalo(entregue, hoje)}
          onAbrir={() => setAberto({ tipo: "entregue" })} onRemover={() => onEntregue(VAZIO)} />
      )}
      {campos.map((f) => (
        <Pilula key={f.id} rotulo={opcao(f.field)?.label ?? f.field}
          valor={f.field === "status" ? status.find((s) => s.value === f.value)?.label ?? f.value : f.value}
          onAbrir={() => setAberto({ tipo: "campo", id: f.id, field: f.field, value: f.value })} onRemover={() => onRemoverCampo(f.id)} />
      ))}
      <button type="button" onClick={() => setAberto(aberto?.tipo === "menu" ? null : { tipo: "menu" })}
        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium"
        style={{ border: "1px dashed var(--accent)", color: "var(--accent)" }}>
        <Plus size={12} /> Adicionar filtro
      </button>
      {algum && (
        <button type="button" onClick={() => { onLimparTudo(); setAberto(null); }} className="px-2 py-1.5 text-xs" style={{ color: "#ef4444" }}>
          Limpar tudo
        </button>
      )}

      {aberto && (
        <div className="absolute right-0 top-full mt-2 z-30 rounded-xl shadow-2xl max-w-[calc(100vw-2rem)]"
          style={{ background: "var(--surface)", border: "1px solid var(--border2, var(--border))" }}>
          {aberto.tipo === "menu" && (
            <div className="p-1.5 w-60 max-h-80 overflow-y-auto">
              <p className="px-2.5 pt-1.5 pb-1 text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--text3)" }}>Filtrar por…</p>
              <button type="button" onClick={() => setAberto({ tipo: "agendada" })} className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs hover:bg-[var(--surface2)]" style={{ color: "var(--text)" }}>Data agendada</button>
              <button type="button" onClick={() => setAberto({ tipo: "entregue" })} className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-semibold hover:bg-[var(--surface2)]" style={{ color: "var(--accent)" }}>Data entregue</button>
              <div className="my-1" style={{ borderTop: "1px solid var(--border)" }} />
              {opcoes.map((o) => (
                <button key={o.value} type="button" onClick={() => setAberto({ tipo: "campo", field: o.value, value: "" })}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs hover:bg-[var(--surface2)]" style={{ color: "var(--text)" }}>
                  {o.label}
                </button>
              ))}
            </div>
          )}
          {(aberto.tipo === "agendada" || aberto.tipo === "entregue") && (
            <div className="w-[calc(100vw-2rem)] sm:w-auto">
              <p className="px-3 pt-2.5 text-[10px] font-bold uppercase tracking-widest" style={{ color: aberto.tipo === "entregue" ? "var(--accent)" : "var(--text3)" }}>
                Data {aberto.tipo}
              </p>
              <CalendarioIntervalo key={aberto.tipo} valor={aberto.tipo === "agendada" ? agendada : entregue}
                onAplicar={(i) => { (aberto.tipo === "agendada" ? onAgendada : onEntregue)(i); setAberto(null); }}
                onLimpar={() => { (aberto.tipo === "agendada" ? onAgendada : onEntregue)(VAZIO); setAberto(null); }} />
            </div>
          )}
          {aberto.tipo === "campo" && (
            <form className="p-3 w-72 flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); salvarCampo(); }}>
              <label className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--text3)" }}>{opcao(aberto.field)?.label ?? aberto.field}</label>
              {opcao(aberto.field)?.type === "select" ? (
                <select autoFocus value={aberto.value} onChange={(e) => setAberto({ ...aberto, value: e.target.value })}
                  className="px-3 py-2 rounded-lg text-xs outline-none" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }}>
                  <option value="">Selecione...</option>
                  {status.filter((s) => s.value).map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
              ) : (
                <input autoFocus type={opcao(aberto.field)?.type || "text"} value={aberto.value} placeholder={opcao(aberto.field)?.placeholder || "Digite o valor..."}
                  onChange={(e) => setAberto({ ...aberto, value: e.target.value })}
                  className="px-3 py-2 rounded-lg text-xs outline-none" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }} />
              )}
              <button type="submit" className="self-end px-3 py-1.5 rounded-lg text-xs font-semibold text-white" style={{ background: "var(--accent)" }}>Aplicar</button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
