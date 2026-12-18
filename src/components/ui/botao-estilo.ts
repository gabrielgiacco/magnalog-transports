import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

export type VarianteBotao = "primary" | "ghost" | "danger" | "success";
export type TamanhoBotao = "sm" | "md" | "lg";

const BASE = "inline-flex items-center justify-center gap-2 font-semibold rounded-lg transition-all cursor-pointer border";
const VARIANTES: Record<VarianteBotao, string> = {
  primary: "bg-blue-600 text-white border-blue-600 hover:bg-blue-700 hover:border-blue-700 active:scale-95",
  ghost: "hover:bg-neutral-800 active:scale-95",
  danger: "bg-red-500/10 text-red-400 border-red-500/30 hover:bg-red-500/20 active:scale-95",
  success: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20 active:scale-95",
};
const TAMANHOS: Record<TamanhoBotao, string> = { sm: "text-xs px-3 py-1.5", md: "text-sm px-4 py-2", lg: "text-sm px-5 py-2.5" };

/** Classes do Button; o BotaoLink usa as mesmas para o link parecer botao. */
export function classeBotao(variant: VarianteBotao, size: TamanhoBotao, desabilitado?: boolean, extra?: string) {
  return cn(BASE, VARIANTES[variant], TAMANHOS[size], desabilitado && "opacity-50 cursor-not-allowed", extra);
}

export function estiloBotao(variant: VarianteBotao): CSSProperties {
  return {
    background: variant === "ghost" ? "var(--surface2)" : undefined,
    color: variant === "ghost" ? "var(--text2)" : undefined,
    borderColor: variant === "ghost" ? "var(--border)" : undefined,
    fontFamily: "'Inter', sans-serif",
  };
}
