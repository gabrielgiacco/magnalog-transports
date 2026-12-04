"use client";
import { useState } from "react";
import toast from "react-hot-toast";
import { Clock } from "lucide-react";
import { Button, Modal } from "@/components/ui";
import { MOTIVOS_ATRASO, rotuloMotivoAtraso, type CodigoMotivoAtraso } from "@/lib/motivo-atraso";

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
export const motivoDoAtraso = (s: DiariaSugerida, porque?: string) =>
  `Atraso de ${s.dias} dia(s): agendada ${ddmm(s.agendada)}, entregue ${ddmm(s.entregue)}${porque ? ` — ${porque}` : ""}`;

interface Props {
  entregaId: string;
  sugestao: DiariaSugerida | null;
  diariasExistentes: number;
  /** Houve diaria. Recebe o motivo do atraso escolhido, para preencher o lancamento. */
  onSim: (motivo: string) => void;
  onNao: () => void;
}

/**
 * Entregue depois do agendado: pergunta por que nao saiu no dia (grava na
 * entrega, vai para as estatisticas) e se houve diaria.
 */
export function DiariaSugeridaModal({ entregaId, sugestao, diariasExistentes, onSim, onNao }: Props) {
  return (
    <Modal open={!!sugestao} onClose={onNao} title="Entregue fora do dia agendado" size="sm">
      {sugestao && (
        <Pergunta entregaId={entregaId} sugestao={sugestao} diariasExistentes={diariasExistentes} onSim={onSim} onNao={onNao} />
      )}
    </Modal>
  );
}

function Pergunta({ entregaId, sugestao, diariasExistentes, onSim, onNao }: Props & { sugestao: DiariaSugerida }) {
  const [motivo, setMotivo] = useState<CodigoMotivoAtraso | null>(null);
  const [texto, setTexto] = useState("");
  const [salvando, setSalvando] = useState(false);
  const pronto = !!motivo && (motivo !== "OUTROS" || !!texto.trim());

  async function salvar(houveDiaria: boolean) {
    if (!pronto) return;
    setSalvando(true);
    try {
      const res = await fetch(`/api/entregas/${entregaId}/motivo-atraso`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ motivo, texto }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { toast.error(d.error || "Erro ao salvar o motivo"); return; }
      if (houveDiaria) onSim(rotuloMotivoAtraso(motivo, texto));
      else onNao();
    } catch {
      toast.error("Erro ao salvar o motivo");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="p-3 rounded-xl flex items-start gap-3" style={{ background: "rgba(217,119,6,.08)", border: "1px solid rgba(217,119,6,.3)" }}>
        <Clock size={18} style={{ color: "#d97706", flexShrink: 0, marginTop: 1 }} />
        <p className="text-sm" style={{ color: "var(--text2)" }}>
          A entrega estava agendada para <b>{ddmm(sugestao.agendada)}</b> e foi entregue em{" "}
          <b>{ddmm(sugestao.entregue)}</b> — {sugestao.dias} dia(s) depois.
          {diariasExistentes > 0 && <> Esta entrega já tem {diariasExistentes} diária(s) lançada(s).</>}
        </p>
      </div>

      <div>
        <p className="text-xs font-bold mb-2" style={{ color: "var(--text2)" }}>Por que não foi entregue no dia agendado?</p>
        <div className="grid grid-cols-2 gap-1.5">
          {MOTIVOS_ATRASO.map((m) => (
            <button key={m.codigo} type="button" onClick={() => setMotivo(m.codigo)}
              className="px-2.5 py-2 rounded-lg text-xs text-left border transition-colors"
              style={motivo === m.codigo
                ? { background: "rgba(249,115,22,.12)", borderColor: "var(--accent)", color: "var(--text)", fontWeight: 700 }
                : { background: "var(--surface2)", borderColor: "var(--border)", color: "var(--text2)" }}>
              {m.rotulo}
            </button>
          ))}
        </div>
        {motivo === "OUTROS" && (
          <input autoFocus value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={300}
            placeholder="Descreva o motivo..."
            className="mt-2 w-full px-3 py-2 rounded-lg text-sm border outline-none"
            style={{ background: "var(--surface2)", borderColor: "var(--border)", color: "var(--text)" }} />
        )}
      </div>

      <div className="pt-4 border-t space-y-2" style={{ borderColor: "var(--border)" }}>
        <p className="text-xs" style={{ color: "var(--text3)" }}>Houve diária?</p>
        <div className="flex justify-end gap-3">
          <Button variant="ghost" onClick={() => salvar(false)} disabled={!pronto || salvando}>Não houve</Button>
          <Button onClick={() => salvar(true)} disabled={!pronto || salvando}>Sim, lançar diária</Button>
        </div>
      </div>
    </div>
  );
}
