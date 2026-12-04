"use client";
import { useState } from "react";
import toast from "react-hot-toast";
import { DollarSign } from "lucide-react";
import { Button, Input, Modal, Textarea } from "@/components/ui";

interface Props {
  open: boolean;
  onClose: () => void;
  entregaId: string;
  razaoSocial?: string | null;
  /** Motivo ja preenchido (ex.: atraso calculado pelo agendamento) */
  motivoInicial?: string;
  /** Chamado depois de criar, antes de fechar */
  onCriada?: () => void | Promise<void>;
}

export function GerarDiariaModal({ open, onClose, entregaId, razaoSocial, motivoInicial, onCriada }: Props) {
  return (
    <Modal open={open} onClose={onClose} title="Gerar Diária" size="sm">
      {/* So monta aberto: o formulario nasce limpo (ou com o motivo sugerido) a cada abertura */}
      {open && (
        <FormDiaria entregaId={entregaId} razaoSocial={razaoSocial} motivoInicial={motivoInicial} onClose={onClose} onCriada={onCriada} />
      )}
    </Modal>
  );
}

function FormDiaria({ entregaId, razaoSocial, motivoInicial, onClose, onCriada }: Omit<Props, "open">) {
  const [form, setForm] = useState({ motivo: motivoInicial || "", valor: "", observacoes: "" });
  const [salvando, setSalvando] = useState(false);

  async function gerar() {
    setSalvando(true);
    try {
      const res = await fetch("/api/diarias", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entregaId,
          motivo: form.motivo || null,
          valor: form.valor ? parseFloat(form.valor.replace(",", ".")) : 0,
          observacoes: form.observacoes || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Erro ao gerar diária");
        return;
      }
      await onCriada?.();
      onClose();
      toast.success(`Diária ${data.numero} criada${data.valor === 0 ? " (valor pendente)" : ""}`);
    } catch {
      toast.error("Erro ao gerar diária");
    } finally { setSalvando(false); }
  }

  return (
    <>
      <div className="space-y-4">
        <div className="p-3 rounded-xl flex items-start gap-2" style={{ background: "rgba(217,119,6,.08)", border: "1px solid rgba(217,119,6,.3)" }}>
          <DollarSign size={16} style={{ color: "#d97706", flexShrink: 0, marginTop: 1 }} />
          <div className="text-xs" style={{ color: "var(--text2)" }}>
            Cria uma cobrança de diária pro cliente <strong>{razaoSocial}</strong>. A entrega continua com o status atual.
          </div>
        </div>
        <Input
          label="Motivo (opcional)"
          value={form.motivo}
          onChange={(e) => setForm((f) => ({ ...f, motivo: e.target.value }))}
          placeholder="ex: atraso 1 dia, reagendamento"
        />
        <div>
          <Input
            label="Valor (R$)"
            type="text"
            value={form.valor}
            onChange={(e) => setForm((f) => ({ ...f, valor: e.target.value }))}
            placeholder="0,00"
          />
          <div className="text-[10px] mt-1" style={{ color: "var(--text3)" }}>
            Deixe zerado para preencher o valor depois no Faturamento.
          </div>
        </div>
        <Textarea
          label="Observações"
          value={form.observacoes}
          onChange={(e) => setForm((f) => ({ ...f, observacoes: e.target.value }))}
          rows={3}
        />
      </div>
      <div className="flex justify-end gap-3 mt-6 pt-4 border-t" style={{ borderColor: "var(--border)" }}>
        <Button variant="ghost" onClick={onClose}>Cancelar</Button>
        <button
          onClick={gerar}
          disabled={salvando}
          className="inline-flex items-center gap-1.5 text-sm font-bold px-4 py-2 rounded-lg transition-all hover:opacity-90 disabled:opacity-50"
          style={{ background: "#d97706", color: "white" }}
        >
          <DollarSign size={14} /> {salvando ? "Salvando..." : "Gerar Diária"}
        </button>
      </div>
    </>
  );
}
