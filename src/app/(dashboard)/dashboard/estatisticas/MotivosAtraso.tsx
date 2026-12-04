"use client";
import { rotuloMotivoAtraso, SEM_MOTIVO } from "@/lib/motivo-atraso";
import { fmtNum } from "./graficos";

/** Barras simples: quantas atrasadas por motivo. Clicar abre as entregas daquele motivo. */
export function MotivosAtraso({ dados, onMotivo }: {
  dados: { motivo: string; n: number }[];
  onMotivo: (motivo: string, rotulo: string) => void;
}) {
  const total = dados.reduce((s, d) => s + d.n, 0);
  const maior = Math.max(...dados.map((d) => d.n), 1);
  return (
    <div className="space-y-1.5">
      {dados.map((d) => {
        const rotulo = rotuloMotivoAtraso(d.motivo);
        const sem = d.motivo === SEM_MOTIVO;
        return (
          <button key={d.motivo} onClick={() => onMotivo(d.motivo, rotulo)}
            className="w-full flex items-center gap-3 text-xs text-left rounded-lg px-1 py-1 hover:bg-[var(--surface2)] transition-colors">
            <span className="w-48 shrink-0 truncate" style={{ color: sem ? "var(--text3)" : "var(--text2)" }}>{rotulo}</span>
            <span className="flex-1 h-4 rounded" style={{ background: "var(--surface2)" }}>
              <span className="block h-4 rounded" style={{ width: `${(d.n / maior) * 100}%`, background: sem ? "#737373" : "#ff4d4f" }} />
            </span>
            <span className="w-20 shrink-0 text-right tabular-nums" style={{ color: "var(--text2)" }}>
              {fmtNum(d.n)} <span style={{ color: "var(--text3)" }}>({fmtNum((d.n / total) * 100)}%)</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
