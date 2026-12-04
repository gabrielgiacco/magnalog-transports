"use client";
import { Info } from "lucide-react";

/**
 * Icone "i" com explicacao em linguagem simples. Abre ao passar o mouse e,
 * no celular, ao tocar (foco).
 */
export function Dica({ children, largura = 300 }: { children: React.ReactNode; largura?: number }) {
  return (
    <span className="relative inline-flex group align-middle" tabIndex={0} aria-label="Como ler este gráfico">
      <Info size={14} className="cursor-help opacity-60 group-hover:opacity-100 group-focus:opacity-100" style={{ color: "var(--accent)" }} />
      <span
        role="tooltip"
        className="invisible opacity-0 group-hover:visible group-hover:opacity-100 group-focus:visible group-focus:opacity-100 transition-opacity
          absolute left-1/2 -translate-x-1/2 top-6 z-30 rounded-xl p-3 text-[12px] leading-relaxed font-normal font-sans normal-case tracking-normal shadow-xl space-y-1.5"
        style={{ width: largura, maxWidth: "80vw", background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text2)" }}
      >
        {children}
      </span>
    </span>
  );
}
