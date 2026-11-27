"use client";
import { Input } from "@/components/ui";

// Quem deixou a carga na Magnalog. Gravado por NF; usado na importacao do XML
// e no card Recebimento da entrega. A Declaracao de Recebimento puxa daqui.
export type DadosChegada = {
  transportadoraChegada: string;
  motoristaChegada: string;
  motoristaCpfChegada: string;
  placaChegada: string;
};

export const CHEGADA_VAZIA: DadosChegada = {
  transportadoraChegada: "",
  motoristaChegada: "",
  motoristaCpfChegada: "",
  placaChegada: "",
};

function maskCPF(v: string) {
  const d = (v || "").replace(/\D/g, "").slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

export function CamposChegada({ value, onChange }: { value: DadosChegada; onChange: (v: DadosChegada) => void }) {
  const set = (campo: keyof DadosChegada, v: string) => onChange({ ...value, [campo]: v });
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <Input label="Transportadora" value={value.transportadoraChegada}
        onChange={(e) => set("transportadoraChegada", e.target.value)}
        placeholder="Ex: PORTO LOG E TRANSP LTDA" />
      <Input label="Motorista" value={value.motoristaChegada}
        onChange={(e) => set("motoristaChegada", e.target.value)}
        placeholder="Nome completo" />
      <Input label="CPF" value={value.motoristaCpfChegada} maxLength={14} inputMode="numeric"
        onChange={(e) => set("motoristaCpfChegada", maskCPF(e.target.value))}
        placeholder="000.000.000-00" />
      <Input label="Placa(s)" value={value.placaChegada}
        onChange={(e) => set("placaChegada", e.target.value.toUpperCase())}
        placeholder="ABC1D23 / XYZ2E34" />
    </div>
  );
}
