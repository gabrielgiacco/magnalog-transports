"use client";
import { Truck } from "lucide-react";
import { Card } from "@/components/ui";

// Quem deixou a carga na Magnalog, gravado por NF na importacao do XML.
// NFs que vieram no mesmo caminhao aparecem juntas num bloco so.
type NotaChegada = {
  numero: string;
  transportadoraChegada?: string | null;
  motoristaChegada?: string | null;
  motoristaCpfChegada?: string | null;
  placaChegada?: string | null;
};

function Dado({ label, valor, mono }: { label: string; valor?: string | null; mono?: boolean }) {
  return (
    <div>
      <div className="text-[9px] font-mono uppercase tracking-widest text-slate-400 dark:text-neutral-500 mb-0.5">{label}</div>
      <div className={`text-sm font-medium ${mono ? "font-mono text-xs" : ""}`} style={{ color: valor ? "var(--text)" : "var(--text3)" }}>
        {valor || "—"}
      </div>
    </div>
  );
}

export function RecebimentoCard({ notas }: { notas: NotaChegada[] }) {
  const grupos = new Map<string, { nota: NotaChegada; numeros: string[] }>();
  for (const n of notas) {
    if (!n.transportadoraChegada && !n.motoristaChegada && !n.motoristaCpfChegada && !n.placaChegada) continue;
    const chave = [n.transportadoraChegada, n.motoristaChegada, n.motoristaCpfChegada, n.placaChegada].join("|");
    const g = grupos.get(chave);
    if (g) g.numeros.push(n.numero);
    else grupos.set(chave, { nota: n, numeros: [n.numero] });
  }
  if (grupos.size === 0) return null;

  return (
    <Card>
      <div className="flex items-center gap-2 font-head text-sm font-bold mb-3">
        <Truck size={15} style={{ color: "var(--accent)" }} /> Recebimento — quem deixou a carga
      </div>
      <div className="space-y-4">
        {Array.from(grupos.values()).map(({ nota, numeros }) => (
          <div key={numeros.join(",")}>
            {grupos.size > 1 || numeros.length < notas.length ? (
              <div className="text-[10px] font-mono mb-2" style={{ color: "var(--text3)" }}>NF {numeros.join(", ")}</div>
            ) : null}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Dado label="Transportadora" valor={nota.transportadoraChegada} />
              <Dado label="Motorista" valor={nota.motoristaChegada} />
              <Dado label="CPF" valor={nota.motoristaCpfChegada} mono />
              <Dado label="Placa(s)" valor={nota.placaChegada} mono />
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
