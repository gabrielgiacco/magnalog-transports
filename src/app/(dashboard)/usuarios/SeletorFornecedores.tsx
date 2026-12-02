"use client";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { Search, X, Check, Plus } from "lucide-react";
import { formatCNPJ } from "@/lib/utils";

// Fornecedores (emitentes) que um usuario CLIENTE enxerga no portal. Escolhe
// da lista de quem ja tem NF no sistema, buscando por nome ou CNPJ, em vez de
// digitar CNPJs separados por virgula (que errava digito e separador).
export type FornecedorCatalogo = { cnpj: string; razao: string; nfs: number };

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function SeletorFornecedores({ catalogo, value, onChange }: {
  catalogo: FornecedorCatalogo[];
  value: string[];
  onChange: (cnpjs: string[]) => void;
}) {
  const [busca, setBusca] = useState("");
  const [manual, setManual] = useState(false);
  const [cnpjManual, setCnpjManual] = useState("");

  const porCnpj = useMemo(() => new Map(catalogo.map((f) => [f.cnpj, f])), [catalogo]);
  const selecionados = new Set(value);

  const termo = semAcento(busca.trim());
  const digitos = busca.replace(/\D/g, "");
  const filtrados = catalogo.filter((f) =>
    !termo || semAcento(f.razao).includes(termo) || (digitos.length > 0 && f.cnpj.includes(digitos)),
  );

  // Fornecedor com varias unidades (CNPJs) na busca: atalho para pegar todas
  const porRazao = new Map<string, FornecedorCatalogo[]>();
  for (const f of filtrados) porRazao.set(f.razao, [...(porRazao.get(f.razao) || []), f]);
  const grupos = Array.from(porRazao.entries())
    .filter(([, lista]) => lista.length > 1 && lista.some((f) => !selecionados.has(f.cnpj)));

  const alternar = (cnpj: string) =>
    onChange(selecionados.has(cnpj) ? value.filter((c) => c !== cnpj) : [...value, cnpj]);

  function adicionarManual() {
    const d = cnpjManual.replace(/\D/g, "");
    if (d.length !== 14) { toast.error(`CNPJ precisa ter 14 dígitos (tem ${d.length})`); return; }
    if (!selecionados.has(d)) onChange([...value, d]);
    setCnpjManual("");
    setManual(false);
  }

  return (
    <div className="space-y-2">
      <label className="text-[10px] uppercase tracking-widest font-mono" style={{ color: "var(--text3)" }}>
        Fornecedores que este cliente vê no portal
      </label>

      {/* Escolhidos */}
      {value.length === 0 ? (
        <p className="text-xs px-3 py-2 rounded-lg" style={{ background: "rgba(245,158,11,.08)", border: "1px solid rgba(245,158,11,.3)", color: "#d97706" }}>
          Nenhum fornecedor: o cliente entra no portal e não vê nenhuma NF.
        </p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {value.map((cnpj) => {
            const f = porCnpj.get(cnpj);
            return (
              <span key={cnpj} className="inline-flex items-center gap-1.5 pl-2.5 pr-1 py-1 rounded-lg text-xs"
                style={{ background: "rgba(249,115,22,.1)", border: "1px solid rgba(249,115,22,.35)", color: "var(--text)" }}>
                <span className="font-semibold">{f?.razao || "Sem NF ainda"}</span>
                <span className="font-mono text-[10px]" style={{ color: "var(--text3)" }}>{formatCNPJ(cnpj)}</span>
                <button type="button" onClick={() => alternar(cnpj)} aria-label={`Remover ${formatCNPJ(cnpj)}`}
                  className="p-0.5 rounded hover:bg-[var(--surface2)]" style={{ color: "var(--text3)" }}>
                  <X size={12} />
                </button>
              </span>
            );
          })}
        </div>
      )}

      {/* Busca + lista */}
      <div className="rounded-lg overflow-hidden" style={{ border: "1px solid var(--border)" }}>
        <div className="flex items-center gap-2 px-3 py-2" style={{ background: "var(--surface2)", borderBottom: "1px solid var(--border)" }}>
          <Search size={14} style={{ color: "var(--text3)" }} />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome ou CNPJ..."
            className="flex-1 bg-transparent outline-none text-sm" style={{ color: "var(--text)" }} />
        </div>
        <div className="max-h-56 overflow-y-auto">
          {grupos.map(([razao, lista]) => (
            <button key={`g-${razao}`} type="button"
              onClick={() => onChange(Array.from(new Set([...value, ...lista.map((f) => f.cnpj)])))}
              className="w-full flex items-center gap-2 px-3 py-2 text-left text-xs font-semibold hover:bg-[var(--surface2)]"
              style={{ color: "var(--accent)", borderBottom: "1px solid var(--border)" }}>
              <Plus size={13} /> Adicionar todas as {lista.length} unidades de {razao}
            </button>
          ))}
          {filtrados.length === 0 && (
            <p className="px-3 py-3 text-xs" style={{ color: "var(--text3)" }}>Nenhum fornecedor com NF encontrado. Use &quot;Digitar CNPJ&quot; abaixo.</p>
          )}
          {filtrados.map((f) => {
            const marcado = selecionados.has(f.cnpj);
            return (
              <button key={f.cnpj} type="button" onClick={() => alternar(f.cnpj)}
                className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-[var(--surface2)] transition-colors"
                style={{ borderBottom: "1px solid var(--border)" }}>
                <span className="w-4 h-4 rounded flex items-center justify-center flex-shrink-0"
                  style={{ background: marcado ? "var(--accent)" : "transparent", border: `1px solid ${marcado ? "var(--accent)" : "var(--border2, var(--border))"}` }}>
                  {marcado && <Check size={11} color="#fff" />}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm truncate" style={{ color: "var(--text)" }}>{f.razao}</span>
                  <span className="block text-[10px] font-mono" style={{ color: "var(--text3)" }}>{formatCNPJ(f.cnpj)}</span>
                </span>
                <span className="text-[10px] font-mono flex-shrink-0" style={{ color: "var(--text3)" }}>{f.nfs} NF{f.nfs !== 1 ? "s" : ""}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Fornecedor que ainda nao tem NF no sistema */}
      {!manual ? (
        <button type="button" onClick={() => setManual(true)} className="text-xs hover:underline" style={{ color: "var(--text3)" }}>
          + Digitar CNPJ de fornecedor que ainda não tem NF
        </button>
      ) : (
        <div className="flex gap-2">
          <input value={cnpjManual} onChange={(e) => setCnpjManual(e.target.value)} autoFocus
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); adicionarManual(); } if (e.key === "Escape") setManual(false); }}
            placeholder="00.000.000/0000-00"
            className="flex-1 px-3 py-2 rounded-lg text-sm font-mono outline-none"
            style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }} />
          <button type="button" onClick={adicionarManual} className="px-3 py-2 rounded-lg text-xs font-semibold"
            style={{ background: "var(--accent)", color: "#fff" }}>Adicionar</button>
          <button type="button" onClick={() => setManual(false)} className="px-2 text-xs" style={{ color: "var(--text3)" }}>Cancelar</button>
        </div>
      )}
    </div>
  );
}
