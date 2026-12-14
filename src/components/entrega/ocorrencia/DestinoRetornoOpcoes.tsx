"use client";
import { DESTINOS_RETORNO, type DestinoRetorno } from "./tipos";

// Cards de escolha do destino da NF que voltou (radio de um so valor).
export function DestinoRetornoOpcoes({ valor, onChange }: { valor: DestinoRetorno | null; onChange: (v: DestinoRetorno) => void }) {
  return (
    <div role="radiogroup" aria-label="Destino da NF que voltou" className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      {DESTINOS_RETORNO.map((d) => {
        const ativo = valor === d.valor;
        return (
          <button
            key={d.valor}
            type="button"
            role="radio"
            aria-checked={ativo}
            onClick={() => onChange(d.valor)}
            className="text-left p-3 rounded-xl border transition-all"
            style={{ borderColor: ativo ? "var(--accent)" : "var(--border)", background: ativo ? "var(--surface2)" : "transparent" }}
          >
            <div className="text-sm font-semibold">{d.titulo}</div>
            <div className="text-xs mt-0.5" style={{ color: "var(--text3)" }}>{d.descricao}</div>
          </button>
        );
      })}
    </div>
  );
}
