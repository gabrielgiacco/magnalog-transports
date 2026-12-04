"use client";
import { Paperclip } from "lucide-react";
import { Button, Modal } from "@/components/ui";

const TIPOS_CANHOTO = ["CANHOTO", "CANHOTO_DESCARGA"];

/**
 * Lembrete antes de finalizar: devolve quantos anexos a entrega tem quando
 * nenhum deles e canhoto, ou null quando ja tem canhoto (ou a consulta falhou —
 * na duvida nao atrapalha a finalizacao).
 */
export async function anexosSemCanhoto(entregaId: string): Promise<number | null> {
  try {
    const r = await fetch(`/api/entregas/${entregaId}/anexos`);
    if (!r.ok) return null;
    const anexos: { tipo: string }[] = await r.json();
    return anexos.some((a) => TIPOS_CANHOTO.includes(a.tipo)) ? null : anexos.length;
  } catch {
    return null;
  }
}

interface Props {
  /** null = fechado; numero = quantos anexos (nao canhoto) a entrega tem */
  totalAnexos: number | null;
  onAnexar: () => void;
  onFinalizar: () => void;
  onClose: () => void;
}

export function AvisoSemCanhotoModal({ totalAnexos, onAnexar, onFinalizar, onClose }: Props) {
  return (
    <Modal open={totalAnexos !== null} onClose={onClose} title="Nenhum canhoto anexado" size="sm">
      <div className="space-y-4">
        <div className="p-3 rounded-xl flex items-start gap-3 bg-amber-500/10 border border-amber-500/20 text-amber-700">
          <Paperclip size={18} className="flex-shrink-0 mt-0.5" />
          <p className="text-sm">
            {totalAnexos
              ? <>Esta entrega tem {totalAnexos} anexo(s), mas <b>nenhum canhoto</b>.</>
              : <>Esta entrega <b>não tem nenhum anexo</b> — o canhoto ainda não foi enviado.</>}
            {" "}Deseja finalizar mesmo assim?
          </p>
        </div>
        <div className="flex justify-end gap-3 pt-4 border-t" style={{ borderColor: "var(--border)" }}>
          <Button variant="ghost" onClick={onAnexar}>Anexar canhoto</Button>
          <Button onClick={onFinalizar}>Finalizar mesmo assim</Button>
        </div>
      </div>
    </Modal>
  );
}
