"use client";
import { Input, Select } from "@/components/ui";
import type { NotaResumo } from "./SelecaoNFsRecusa";

export type StatusDemais = "ENTREGUE" | "FINALIZADO";

// Data e status final das NFs que NAO tiveram problema (ficaram na entrega).
export function DemaisEntreguesCampos({
  entregues,
  dataEntrega,
  onData,
  status,
  onStatus,
}: {
  entregues: NotaResumo[];
  dataEntrega: string;
  onData: (v: string) => void;
  status: StatusDemais;
  onStatus: (v: StatusDemais) => void;
}) {
  const numeros = entregues.map((n) => n.numero).join(", ");
  return (
    <div className="space-y-3 p-3 rounded-xl border" style={{ borderColor: "var(--border)" }}>
      <div className="text-sm font-semibold">As demais NFs ({numeros}) foram entregues?</div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Input type="date" label="Data da entrega *" value={dataEntrega} onChange={(e) => onData(e.target.value)} />
        <Select label="Status final" value={status} onChange={(e) => onStatus(e.target.value as StatusDemais)}>
          <option value="ENTREGUE">Entregue</option>
          <option value="FINALIZADO">Finalizado</option>
        </Select>
      </div>
    </div>
  );
}
