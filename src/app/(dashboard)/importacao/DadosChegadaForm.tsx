"use client";
import { Truck } from "lucide-react";
import { Card } from "@/components/ui";
import { CamposChegada, CHEGADA_VAZIA, type DadosChegada } from "@/components/entrega/CamposChegada";

export { CHEGADA_VAZIA, type DadosChegada };

// Card da importacao: os dados valem para todas as NFs do envio.
export function DadosChegadaForm({ value, onChange }: { value: DadosChegada; onChange: (v: DadosChegada) => void }) {
  return (
    <Card>
      <div className="flex items-center gap-2 font-head text-sm font-bold mb-1">
        <Truck size={15} style={{ color: "var(--accent)" }} /> Quem trouxe a carga
      </div>
      <p className="text-xs mb-3" style={{ color: "var(--text3)" }}>
        Opcional. Vale para todas as NFs desta importação e já vem preenchido na Declaração de Recebimento.
      </p>
      <CamposChegada value={value} onChange={onChange} />
    </Card>
  );
}
