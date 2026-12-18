"use client";
import type { CSSProperties, ReactNode } from "react";
import { classeBotao, estiloBotao, type TamanhoBotao, type VarianteBotao } from "./botao-estilo";

interface Props {
  href: string;
  children: ReactNode;
  variant?: VarianteBotao;
  size?: TamanhoBotao;
  /** Baixa o arquivo em vez de abrir em nova aba. */
  download?: boolean;
  disabled?: boolean;
  className?: string;
  style?: CSSProperties;
  title?: string;
  /** Roda junto com a abertura (ex.: fechar o modal). */
  onClick?: () => void;
}

/**
 * Link com cara de Button que abre em nova aba (ou baixa). Existe porque o
 * navegador do escritorio barra window.open mesmo vindo de clique; um <a
 * target="_blank"> clicado pelo usuario nao e tratado como pop-up.
 */
export function BotaoLink({ href, children, variant = "primary", size = "md", download, disabled, className, style, title, onClick }: Props) {
  const classe = classeBotao(variant, size, disabled, className);
  const estilo = { ...estiloBotao(variant), ...style };
  if (disabled) {
    return <span className={classe} style={estilo} title={title} aria-disabled>{children}</span>;
  }
  return (
    <a href={href} className={classe} style={estilo} title={title} onClick={onClick}
      {...(download ? { download: "" } : { target: "_blank", rel: "noopener" })}>
      {children}
    </a>
  );
}
