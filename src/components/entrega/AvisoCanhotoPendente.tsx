"use client";
import { FileWarning } from "lucide-react";
import { Button } from "@/components/ui";

interface Props {
  /** Sem onAnexar (somente leitura) o aviso aparece sem o botao. */
  onAnexar?: () => void;
}

/** Faixa de aviso no topo da entrega: canhoto nao anexado apos a conclusao. */
export function AvisoCanhotoPendente({ onAnexar }: Props) {
  return (
    <div role="alert" className="flex items-center gap-3 p-3 rounded-xl flex-wrap bg-amber-500/10 border border-amber-500/30">
      <FileWarning size={18} color="#f59e0b" className="flex-shrink-0" />
      <span className="text-sm text-amber-700 dark:text-amber-400 flex-1">
        <b>Canhoto não anexado</b> — esta entrega foi concluída sem o upload do canhoto.
      </span>
      {onAnexar && (
        <Button size="sm" variant="ghost" onClick={onAnexar}>Anexar canhoto</Button>
      )}
    </div>
  );
}
