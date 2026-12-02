"use client";
import { useState } from "react";
import { ChevronDown, X } from "lucide-react";

export interface ComboboxOption {
  value: string;
  label: string;
  sublabel?: string;
}

// Seletor com busca por nome ou CNPJ. Saiu da pagina de normas para ser
// usado tambem no assistente de importacao.
export function ComboboxPesquisa({
  label,
  options,
  value,
  onChange,
  onManual,
  placeholder = "Selecionar...",
  searchPlaceholder = "Buscar...",
  manualLabel = "+ Digitar Manualmente..."
}: {
  label: string;
  options: ComboboxOption[];
  value: string;
  onChange: (val: string) => void;
  onManual?: () => void;
  placeholder?: string;
  searchPlaceholder?: string;
  manualLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const selected = options.find((o) => o.value === value);
  const filtered = options.filter(
    (o) =>
      o.label.toLowerCase().includes(search.toLowerCase()) ||
      (o.sublabel && o.sublabel.toLowerCase().includes(search.toLowerCase()))
  );

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange("");
    setSearch("");
  };

  return (
    <div className="flex flex-col gap-1.5 w-full relative">
      <label className="text-[10px] uppercase tracking-widest font-mono" style={{ color: "var(--text3)" }}>{label}</label>
      <div
        className="w-full px-3 py-2 rounded-lg text-sm border cursor-text transition-all flex items-center justify-between gap-1"
        style={{
          background: "var(--surface2)",
          borderColor: open ? "var(--accent)" : "var(--border)",
          color: "var(--text)",
          fontFamily: "'Inter', sans-serif",
          minHeight: "38px"
        }}
        onClick={() => setOpen(true)}
      >
        {open ? (
          <input
            autoFocus
            className="bg-transparent outline-none w-full"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onBlur={() => setTimeout(() => setOpen(false), 200)}
            placeholder={searchPlaceholder}
          />
        ) : (
          <span className={selected ? "text-slate-200 font-semibold truncate" : "opacity-50 truncate"}>
            {selected ? `${selected.label} ${selected.sublabel ? `(${selected.sublabel})` : ""}` : placeholder}
          </span>
        )}
        <div className="flex items-center gap-0.5 flex-shrink-0">
          {selected && !open && (
            <button
              type="button"
              onClick={handleClear}
              className="p-0.5 rounded hover:bg-slate-700/30 transition-colors"
              title="Limpar"
            >
              <X size={14} className="text-red-400" />
            </button>
          )}
          <ChevronDown size={14} style={{ color: "var(--text3)" }} />
        </div>
      </div>

      {open && (
        <div className="absolute top-[100%] left-0 right-0 mt-1 rounded-lg shadow-lg border z-50 overflow-hidden max-h-48 overflow-y-auto"
          style={{ background: "var(--surface)", borderColor: "var(--border)" }}>

          {onManual && (
            <div
              className="flex items-center gap-2 p-3 text-xs hover:bg-slate-800/50 cursor-pointer transition-colors text-[var(--accent)] font-bold uppercase tracking-wider"
              style={{ borderBottom: "1px solid var(--border)" }}
              onMouseDown={(e) => {
                e.preventDefault();
                onManual();
                setOpen(false);
                setSearch("");
              }}
            >
              <span>{manualLabel}</span>
            </div>
          )}

          {filtered.length === 0 ? (
            <div className="p-3 text-xs text-center opacity-50">Nenhum resultado encontrado</div>
          ) : (
            filtered.map((o) => (
              <div key={o.value}
                className="flex flex-col p-3 text-xs hover:bg-slate-800/50 cursor-pointer transition-colors"
                style={{ borderBottom: "1px solid var(--border)" }}
                onMouseDown={(e) => {
                  e.preventDefault();
                  onChange(o.value);
                  setOpen(false);
                  setSearch("");
                }}
              >
                <span className="font-semibold text-slate-200 truncate">{o.label}</span>
                {o.sublabel && (
                  <span className="text-[10px] font-mono text-slate-400 mt-0.5 truncate">{o.sublabel}</span>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
