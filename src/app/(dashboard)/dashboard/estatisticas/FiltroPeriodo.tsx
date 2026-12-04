"use client";
import { PRESETS, type Intervalo, type Preset } from "@/lib/estatisticas/periodo";

const campo = "px-2.5 py-1.5 rounded-lg text-xs border outline-none";
const estilo = { background: "var(--surface2)", borderColor: "var(--border)", color: "var(--text)" };

/** Periodo das estatisticas: atalhos ou datas livres, e o corte do canhoto. */
export function FiltroPeriodo({ preset, intervalo, corteCanhoto, mostrarCorte, onPreset, onIntervalo, onCorte }: {
  preset: Preset;
  intervalo: Intervalo;
  corteCanhoto: string;
  mostrarCorte: boolean;
  onPreset: (p: Preset) => void;
  onIntervalo: (i: Intervalo) => void;
  onCorte: (d: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {PRESETS.map((p) => (
        <button key={p.valor} onClick={() => onPreset(p.valor)}
          className={`px-3 py-1.5 rounded-full text-xs border ${preset === p.valor ? "border-[var(--accent)] text-[var(--accent)] font-bold" : ""}`}
          style={preset === p.valor ? undefined : { borderColor: "var(--border)", color: "var(--text3)" }}>
          {p.rotulo}
        </button>
      ))}
      {preset === "personalizado" && (
        <span className="flex items-center gap-1.5 text-xs" style={{ color: "var(--text3)" }}>
          <input type="date" className={campo} style={estilo} value={intervalo.inicio} max={intervalo.fim}
            onChange={(e) => e.target.value && onIntervalo({ ...intervalo, inicio: e.target.value })} />
          até
          <input type="date" className={campo} style={estilo} value={intervalo.fim} min={intervalo.inicio}
            onChange={(e) => e.target.value && onIntervalo({ ...intervalo, fim: e.target.value })} />
        </span>
      )}
      {mostrarCorte && (
        <label className="flex items-center gap-1.5 text-xs ml-auto" style={{ color: "var(--text3)" }}
          title="Antes desta data o canhoto não era anexado no sistema; as contas de canhoto começam aqui">
          Canhoto a partir de
          <input type="date" className={campo} style={estilo} value={corteCanhoto}
            onChange={(e) => e.target.value && onCorte(e.target.value)} />
        </label>
      )}
    </div>
  );
}
