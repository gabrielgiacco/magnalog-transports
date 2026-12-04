"use client";
import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Info } from "lucide-react";

/**
 * Icone "i" com explicacao em linguagem simples. Abre ao passar o mouse e,
 * no celular, ao tocar. A caixa vai para o <body> (posicao fixa) para nao ser
 * cortada por tabela com rolagem ou cartao com overflow escondido.
 */
export function Dica({ texto, children, largura = 300 }: { texto?: string[]; children?: React.ReactNode; largura?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [pos, setPos] = useState<React.CSSProperties | null>(null);

  const abrir = () => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const w = Math.min(largura, window.innerWidth - 16);
    const left = Math.min(Math.max(r.left + r.width / 2 - w / 2, 8), window.innerWidth - w - 8);
    // Perto do fim da tela, abre para cima
    const vertical = r.bottom + 220 > window.innerHeight ? { bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 };
    setPos({ left, width: w, ...vertical });
  };

  return (
    <span ref={ref} className="inline-flex align-middle" tabIndex={0} aria-label="O que significa"
      onMouseEnter={abrir} onMouseLeave={() => setPos(null)} onFocus={abrir} onBlur={() => setPos(null)}
      onClick={(e) => e.stopPropagation()}>
      <Info size={13} className="cursor-help opacity-60 hover:opacity-100" style={{ color: "var(--accent)" }} />
      {pos && createPortal(
        <span role="tooltip" className="fixed z-[100] rounded-xl p-3 text-[12px] leading-relaxed shadow-xl space-y-1.5 pointer-events-none"
          style={{ ...pos, background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text2)" }}>
          {texto?.map((t) => <span key={t} className="block">{t}</span>)}
          {children}
        </span>,
        document.body,
      )}
    </span>
  );
}
