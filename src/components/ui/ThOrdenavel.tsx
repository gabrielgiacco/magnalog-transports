"use client";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";

// Cabecalho de tabela clicavel para ordenar, com o mesmo visual do <Th>.
// Ciclo: 1o clique crescente, 2o decrescente, 3o volta ao padrao (quem
// controla o ciclo e a pagina, via onOrdenar).
export function ThOrdenavel({ col, label, ordem, onOrdenar }: {
  col: string;
  label: React.ReactNode;
  ordem: { col: string; dir: "asc" | "desc" } | null;
  onOrdenar: (col: string) => void;
}) {
  const ativa = ordem?.col === col;
  return (
    <th onClick={() => onOrdenar(col)}
      className="text-left px-4 py-3 text-[10px] uppercase tracking-widest font-normal font-mono cursor-pointer select-none group hover:bg-[var(--surface2)] transition-colors"
      style={{ color: ativa ? "#1a5cdb" : "var(--text3)", borderBottom: "1px solid var(--border)", whiteSpace: "nowrap" }}
      title="Clique para ordenar">
      <span className="inline-flex items-center gap-1">
        {label}
        {ativa && ordem?.dir === "asc" && <ArrowUp size={11} />}
        {ativa && ordem?.dir === "desc" && <ArrowDown size={11} />}
        {!ativa && <ArrowUpDown size={10} className="opacity-0 group-hover:opacity-40 transition-opacity" />}
      </span>
    </th>
  );
}
