"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Dica } from "@/app/(dashboard)/dashboard/estatisticas/Dica";
import { deslocar, hojeSP, periodoDe, type ModoPeriodo } from "@/lib/periodo-portal";
import { EXPLICA_PORTAL } from "./explicacoes";

type Props = { modo: ModoPeriodo | ""; dia: string; onChange: (modo: ModoPeriodo | "", dia: string) => void };

const CAMPO = { background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text)" };

// Seletor de periodo da data de entrega: semana (domingo a sabado) ou quinzena do mes.
export function PeriodoPortal({ modo, dia, onChange }: Props) {
  const periodo = modo ? periodoDe(modo, dia) : null;
  const naFrente = !!periodo && periodo.ate >= hojeSP();

  return (
    <div className="flex items-center gap-2 w-full md:w-auto">
      <select value={modo} aria-label="Período de entrega"
        onChange={(e) => onChange(e.target.value as ModoPeriodo | "", hojeSP())}
        className="flex-1 md:flex-none px-3 py-2.5 rounded-xl text-sm outline-none" style={CAMPO}>
        <option value="">Entregues: todo o período</option>
        <option value="semana">Entregues na semana</option>
        <option value="quinzena">Entregues na quinzena</option>
      </select>
      {modo && periodo && (
        <div className="flex items-center rounded-xl" style={CAMPO}>
          <button type="button" onClick={() => onChange(modo, deslocar(modo, dia, -1))} aria-label="Período anterior"
            className="p-2.5 hover:opacity-70"><ChevronLeft size={14} /></button>
          <span className="text-xs font-semibold whitespace-nowrap px-1">{periodo.rotulo}</span>
          <button type="button" onClick={() => onChange(modo, deslocar(modo, dia, 1))} aria-label="Próximo período"
            disabled={naFrente} className="p-2.5 hover:opacity-70 disabled:opacity-30"><ChevronRight size={14} /></button>
        </div>
      )}
      <Dica texto={EXPLICA_PORTAL.periodo} />
    </div>
  );
}
