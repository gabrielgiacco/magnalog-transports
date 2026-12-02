"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Input } from "@/components/ui";

// Campo de texto com sugestoes. Ao digitar, mostra primeiro quem COMECA com o
// que foi digitado, depois quem tem alguma palavra que comeca assim ("log"
// acha "PORTO LOGISTICA"), sem diferenca de acento ou maiuscula. A seta a
// direita abre a lista completa sem precisar digitar. Teclado: setas navegam,
// Enter escolhe, Esc fecha. Continua aceitando texto livre.
const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function CampoSugestao({ label, value, onChange, opcoes, placeholder, maxItens = 8 }: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  opcoes: string[];
  placeholder?: string;
  maxItens?: number;
}) {
  const [aberta, setAberta] = useState(false);
  const [completa, setCompleta] = useState(false); // aberta pela seta: mostra todos
  const [ativo, setAtivo] = useState(0);
  const caixa = useRef<HTMLDivElement>(null);
  const termo = semAcento(value.trim());

  const lista = useMemo(() => {
    if (completa) return opcoes;
    if (!termo) return [];
    const comeca: string[] = [];
    const palavra: string[] = [];
    for (const o of opcoes) {
      const n = semAcento(o);
      if (n === termo) continue; // ja esta escrito igual: nada a sugerir
      if (n.startsWith(termo)) comeca.push(o);
      else if (n.split(/[\s./-]+/).some((w) => w.startsWith(termo))) palavra.push(o);
    }
    return [...comeca, ...palavra].slice(0, maxItens);
  }, [completa, termo, opcoes, maxItens]);

  const mostrar = aberta && lista.length > 0;

  // Fecha ao clicar fora (aberta pela seta, o campo pode nem estar com foco)
  useEffect(() => {
    if (!aberta) return;
    const fora = (e: MouseEvent) => { if (!caixa.current?.contains(e.target as Node)) setAberta(false); };
    document.addEventListener("mousedown", fora);
    return () => document.removeEventListener("mousedown", fora);
  }, [aberta]);

  function escolher(o: string) {
    onChange(o);
    setAberta(false);
  }

  function alternarSeta() {
    if (aberta && completa) { setAberta(false); return; }
    setCompleta(true);
    setAberta(true);
    setAtivo(Math.max(0, opcoes.indexOf(value)));
  }

  // Destaca o trecho que bate com o que foi digitado (so na busca digitada)
  function destacar(o: string) {
    if (completa || !termo) return o;
    // letra a letra, para a posicao bater com o texto original mesmo com acento
    const n = o.split("").map((c) => semAcento(c) || c).join("");
    let i = n.startsWith(termo) ? 0 : -1;
    if (i < 0) {
      const m = n.match(new RegExp(`(^|[\\s./-])${termo.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
      i = m ? (m.index ?? 0) + m[1].length : -1;
    }
    if (i < 0) return o;
    return (
      <>
        {o.slice(0, i)}
        <span style={{ color: "var(--accent)", fontWeight: 700 }}>{o.slice(i, i + termo.length)}</span>
        {o.slice(i + termo.length)}
      </>
    );
  }

  return (
    <div className="relative" ref={caixa}>
      <Input label={label} value={value} placeholder={placeholder} autoComplete="off" className="pr-9"
        onChange={(e) => { onChange(e.target.value); setCompleta(false); setAberta(true); setAtivo(0); }}
        onBlur={() => { if (!completa) setAberta(false); }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && !mostrar) { e.preventDefault(); alternarSeta(); return; }
          if (!mostrar) return;
          if (e.key === "ArrowDown") { e.preventDefault(); setAtivo((a) => (a + 1) % lista.length); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setAtivo((a) => (a - 1 + lista.length) % lista.length); }
          else if (e.key === "Enter") { e.preventDefault(); escolher(lista[ativo] ?? lista[0]); }
          else if (e.key === "Escape") setAberta(false);
        }} />
      <button type="button" tabIndex={-1} aria-label={`Ver lista de ${label}`} title="Ver todos"
        onMouseDown={(e) => { e.preventDefault(); alternarSeta(); }}
        className="absolute right-1.5 bottom-[5px] p-1 rounded-md transition-colors hover:bg-[var(--surface)]"
        style={{ color: mostrar && completa ? "var(--accent)" : "var(--text3)" }}>
        <ChevronDown size={16} className={`transition-transform ${mostrar && completa ? "rotate-180" : ""}`} />
      </button>
      {mostrar && (
        <div className="absolute left-0 right-0 top-full mt-1 z-50 rounded-lg overflow-hidden shadow-lg max-h-64 overflow-y-auto"
          style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
          {lista.map((o, i) => (
            <button key={o} type="button"
              onMouseDown={(e) => { e.preventDefault(); escolher(o); }}
              onMouseEnter={() => setAtivo(i)}
              className="w-full text-left px-3 py-2 text-sm transition-colors flex items-center justify-between gap-2"
              style={{
                color: "var(--text)",
                background: i === ativo ? "var(--surface2)" : "transparent",
                borderBottom: i < lista.length - 1 ? "1px solid var(--border)" : undefined,
              }}>
              <span>{destacar(o)}</span>
              {o === value && <span className="text-[10px]" style={{ color: "var(--accent)" }}>atual</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
