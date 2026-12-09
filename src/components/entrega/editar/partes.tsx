"use client";
import { ReactNode } from "react";

// Estado do formulário de edição da entrega (mesmas chaves do formatForEdit da página)
export type EditForm = Record<string, any>;
export type SetCampo = (k: string, v: string) => void;

// Título de seção no padrão do modal: caixa alta azul, quadradinho e separador fino
export function Secao({ titulo, direita, children }: { titulo: string; direita?: ReactNode; children: ReactNode }) {
  return (
    <section className="mb-5">
      <div className="flex items-center justify-between gap-3 pb-2 mb-3" style={{ borderBottom: "1px solid var(--border)" }}>
        <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest" style={{ color: "var(--accent)" }}>
          <span className="inline-block w-2 h-2 rounded-[2px]" style={{ background: "var(--accent)" }} />
          {titulo}
        </div>
        {direita}
      </div>
      {children}
    </section>
  );
}

// 8 digitos viram 00000-000; o restante volta como veio
export function formatCep(v: unknown): string {
  const texto = String(v ?? "");
  const digitos = texto.replace(/\D/g, "");
  return digitos.length === 8 ? `${digitos.slice(0, 5)}-${digitos.slice(5)}` : texto;
}

// "Maria da Silva" -> "Maria"
export function primeiroNome(nome?: string | null): string {
  return (nome || "").trim().split(/\s+/)[0] || "";
}

// Número no formato brasileiro (1.500 / 150,5) para as contas por extenso
export function numeroBR(v: unknown): string {
  const n = parseFloat(String(v ?? "")) || 0;
  return n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}
