"use client";
import { ReactNode } from "react";
import { X } from "lucide-react";

// Modal largo das telas de cadastro/edição (padrão aprovado na "Editar Entrega"):
// em lg+ os campos ficam à esquerda e, quando houver, um painel à direita (valores,
// resumo, saldo) com os botões no rodapé dele. Tudo cabe numa tela 1440x900 sem
// rolar; abaixo de lg vira uma coluna só, com a rolagem normal.

type Props = {
  open: boolean;
  onClose: () => void;
  titulo: string;
  subtitulo?: ReactNode;
  /** Campos (lado esquerdo) */
  children: ReactNode;
  /** Painel da direita (opcional). Sem ele, o modal fica só com os campos, mais largo que o Modal comum. */
  painel?: { titulo: string; conteudo: ReactNode };
  /** Botões (Cancelar/Salvar). Vão no rodapé do painel ou, sem painel, no rodapé dos campos. */
  rodape: ReactNode;
  /** Largura em lg+ sem painel (padrão 1100px). Com painel é sempre 1360px. */
  larguraSemPainel?: number;
};

export function ModalLargo({ open, onClose, titulo, subtitulo, children, painel, rodape, larguraSemPainel = 1100 }: Props) {
  if (!open) return null;
  const largura = painel ? 1360 : larguraSemPainel;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      style={{ background: "rgba(15,23,42,0.6)", backdropFilter: "blur(4px)" }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="w-full max-w-[95vw] flex flex-col lg:flex-row rounded-t-2xl sm:rounded-2xl max-h-[95vh] lg:max-h-[92vh] overflow-y-auto lg:overflow-hidden shadow-2xl animate-fadeIn"
        style={{ background: "var(--surface)", border: "1px solid var(--border)", width: `min(${largura}px, 95vw)` }}
      >
        <div className="flex-1 min-w-0 flex flex-col lg:min-h-0 lg:overflow-hidden">
          <div className="h-[3px] flex-shrink-0" style={{ background: "var(--accent)" }} />
          <div className="flex items-start justify-between gap-3 px-5 sm:px-7 pt-5 pb-4 flex-shrink-0" style={{ borderBottom: "1px solid var(--border)" }}>
            <div className="min-w-0">
              <h2 className="font-head text-lg font-bold tracking-tight">{titulo}</h2>
              {subtitulo && <div className="text-xs mt-0.5 truncate" style={{ color: "var(--text3)" }}>{subtitulo}</div>}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar"
              className={`${painel ? "lg:hidden " : ""}p-1.5 rounded-lg flex-shrink-0`}
              style={{ background: "var(--surface2)", color: "var(--text2)" }}
            >
              <X size={16} />
            </button>
          </div>
          <div className="px-5 sm:px-7 py-5 lg:flex-1 lg:overflow-y-auto lg:min-h-0">{children}</div>
          {!painel && (
            <div className="flex justify-end gap-3 px-5 sm:px-7 py-4 flex-shrink-0" style={{ borderTop: "1px solid var(--border)" }}>
              {rodape}
            </div>
          )}
        </div>

        {painel && (
          <aside
            className="w-full lg:w-[420px] flex-shrink-0 flex flex-col lg:min-h-0"
            style={{ background: "color-mix(in srgb, var(--accent) 5%, var(--surface2))", borderLeft: "1px solid var(--border)" }}
          >
            <div className="h-[3px] flex-shrink-0" style={{ background: "linear-gradient(90deg,#1a5cdb,#d92027)" }} />
            <div className="flex items-center justify-between px-5 py-4 flex-shrink-0" style={{ borderBottom: "1px solid var(--border)" }}>
              <div className="text-sm font-bold" style={{ color: "var(--accent)" }}>{painel.titulo}</div>
              <button type="button" onClick={onClose} aria-label="Fechar" className="hidden lg:block p-1.5 rounded-lg" style={{ background: "var(--surface)", color: "var(--text2)" }}>
                <X size={16} />
              </button>
            </div>
            <div className="px-5 py-4 lg:flex-1 lg:overflow-y-auto lg:min-h-0">{painel.conteudo}</div>
            <div className="flex justify-end gap-3 px-5 py-4 flex-shrink-0" style={{ borderTop: "1px solid var(--border)" }}>
              {rodape}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}

// Título de seção no padrão do modal largo: caixa alta azul, quadradinho e separador fino
export function SecaoModal({ titulo, direita, children }: { titulo: string; direita?: ReactNode; children: ReactNode }) {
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

// Botões padrão do rodapé
export function BotoesModal({ onCancelar, onSalvar, salvando, rotulo = "Salvar alterações", desabilitado }: {
  onCancelar: () => void; onSalvar: () => void; salvando?: boolean; rotulo?: string; desabilitado?: boolean;
}) {
  return (
    <>
      <button type="button" onClick={onCancelar} className="text-sm font-semibold px-4 py-2 rounded-lg transition-all hover:opacity-80" style={{ background: "var(--surface2)", color: "var(--text2)", border: "1px solid var(--border)" }}>
        Cancelar
      </button>
      <button
        type="button"
        onClick={onSalvar}
        disabled={salvando || desabilitado}
        className="text-sm font-semibold px-5 py-2 rounded-lg text-white transition-all hover:opacity-90 disabled:opacity-50"
        style={{ background: "var(--accent)" }}
      >
        {salvando ? "Salvando..." : rotulo}
      </button>
    </>
  );
}
