"use client";
import { DollarSign } from "lucide-react";
import { Button, Modal } from "@/components/ui";

export interface DiariaSugerida {
  dias: number;
  agendada: string; // YYYY-MM-DD
  entregue: string; // YYYY-MM-DD
}

/** Dias corridos entre o agendamento e a data em que foi entregue (0 se nao passou). */
export function diariaPorAtraso(dataAgendada: string | null | undefined, entregueYmd: string): DiariaSugerida | null {
  if (!dataAgendada || !entregueYmd) return null;
  const agendada = String(dataAgendada).slice(0, 10);
  const dias = Math.round((Date.parse(entregueYmd) - Date.parse(agendada)) / 86_400_000);
  return dias > 0 ? { dias, agendada, entregue: entregueYmd } : null;
}

export const ddmm = (ymd: string) => `${ymd.slice(8, 10)}/${ymd.slice(5, 7)}`;

/** Motivo que ja vem preenchido no "Gerar Diária" quando a sugestao e aceita. */
export const motivoDoAtraso = (s: DiariaSugerida) =>
  `Atraso de ${s.dias} dia(s): agendada ${ddmm(s.agendada)}, entregue ${ddmm(s.entregue)}`;

interface Props {
  sugestao: DiariaSugerida | null;
  diariasExistentes: number;
  onSim: () => void;
  onNao: () => void;
}

export function DiariaSugeridaModal({ sugestao, diariasExistentes, onSim, onNao }: Props) {
  return (
    <Modal open={!!sugestao} onClose={onNao} title="Houve diária?" size="sm">
      {sugestao && (
        <div className="space-y-4">
          <div className="p-3 rounded-xl flex items-start gap-3" style={{ background: "rgba(217,119,6,.08)", border: "1px solid rgba(217,119,6,.3)" }}>
            <DollarSign size={18} style={{ color: "#d97706", flexShrink: 0, marginTop: 1 }} />
            <p className="text-sm" style={{ color: "var(--text2)" }}>
              A entrega estava agendada para <b>{ddmm(sugestao.agendada)}</b> e foi entregue em{" "}
              <b>{ddmm(sugestao.entregue)}</b> — {sugestao.dias} dia(s) depois. Pode ter ocorrido diária.
              {diariasExistentes > 0 && <> Esta entrega já tem {diariasExistentes} diária(s) lançada(s).</>}
            </p>
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t" style={{ borderColor: "var(--border)" }}>
            <Button variant="ghost" onClick={onNao}>Não houve</Button>
            <Button onClick={onSim}>Sim, lançar diária</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
