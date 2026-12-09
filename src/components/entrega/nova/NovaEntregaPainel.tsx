"use client";
import { useState } from "react";
import { Input } from "@/components/ui";
import { SecaoModal } from "@/components/ui/ModalLargo";
import { calcularSaldoMotorista } from "@/lib/saldo-motorista";
import { formatCurrency } from "@/lib/utils";

type Lado = "principal" | "compl";
type CampoMotorista = { chave: string; label: string; data?: boolean };

// Chaves base do motorista; o complementar acrescenta "Compl" (mesmo padrão do formulário)
const CAMPOS_MOTORISTA: CampoMotorista[] = [
  { chave: "valorMotorista", label: "Combinado" },
  { chave: "valorSaida", label: "Pedágio/Saída" },
  { chave: "adiantamentoMotorista", label: "Adiantamento" },
  { chave: "descontosMotorista", label: "Descontos" },
  { chave: "dataAdiantamento", label: "Data adiantamento", data: true },
  { chave: "dataPagamentoSaldo", label: "Pagamento do saldo", data: true },
];

// Saldo ao vivo pela fórmula oficial (descarga não entra: é reembolso da MAGNA LOG)
function saldoDoLado(form: Record<string, string>, sufixo: string): number {
  const num = (k: string) => parseFloat(form[k + sufixo]) || 0;
  return calcularSaldoMotorista({
    valorMotorista: num("valorMotorista"),
    adiantamentoMotorista: num("adiantamentoMotorista"),
    valorSaida: num("valorSaida"),
    descontosMotorista: num("descontosMotorista"),
  });
}

function CartaoSaldo({ titulo, saldo }: { titulo: string; saldo: number }) {
  return (
    <div className="rounded-xl p-4" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
      <div className="text-[10px] font-bold uppercase tracking-widest mb-1" style={{ color: "var(--text3)" }}>{titulo}</div>
      <div className="font-head text-2xl font-black tracking-tight" style={{ color: saldo < 0 ? "#d92027" : "var(--text)" }}>
        {formatCurrency(saldo)}
      </div>
    </div>
  );
}

type Props = {
  form: Record<string, string>;
  set: (k: string, v: string) => void;
  motoristas: { id: string; nome: string }[];
  showComplFields: boolean;
};

// Lado direito do modal "Nova Entrega": faturamento do cliente e financeiro do motorista
// (principal ou complementar, escolhido pelo seletor quando há carga complementar).
export function NovaEntregaPainel({ form, set, motoristas, showComplFields }: Props) {
  const [ladoEscolhido, setLadoEscolhido] = useState<Lado>("principal");
  // Sem complementar só o principal aparece, mesmo que o seletor tenha ficado em "compl"
  const lado: Lado = showComplFields ? ladoEscolhido : "principal";
  const sufixo = lado === "principal" ? "" : "Compl";

  const nomeDe = (id: string) => (motoristas.find((m) => m.id === id)?.nome || "").trim().split(/\s+/)[0] || "—";

  return (
    <>
      <SecaoModal titulo="Faturamento cliente">
        <div className="grid grid-cols-2 gap-3">
          <Input label="Valor frete" type="number" step="0.01" value={form.valorFrete} onChange={(e) => set("valorFrete", e.target.value)} placeholder="0,00" />
          <Input label="Descarga (reembolso)" type="number" step="0.01" value={form.valorDescarga} onChange={(e) => set("valorDescarga", e.target.value)} placeholder="0,00" />
          <Input label="Armazenagem" type="number" step="0.01" value={form.valorArmazenagem} onChange={(e) => set("valorArmazenagem", e.target.value)} placeholder="0,00" />
          <Input label="Adiantamento" type="number" step="0.01" value={form.adiantamento} onChange={(e) => set("adiantamento", e.target.value)} placeholder="0,00" />
        </div>
      </SecaoModal>

      <SecaoModal titulo="Financeiro do motorista">
        {showComplFields && (
          <div className="flex rounded-lg p-0.5 mb-4" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
            {(["principal", "compl"] as Lado[]).map((l) => {
              const ativo = lado === l;
              return (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLadoEscolhido(l)}
                  className="flex-1 text-xs font-semibold py-1.5 rounded-md truncate transition-all"
                  style={ativo ? { background: "var(--accent)", color: "#fff" } : { color: "var(--text2)" }}
                >
                  {l === "principal" ? `Principal · ${nomeDe(form.motoristaId)}` : `Complementar · ${nomeDe(form.motoristaComplId)}`}
                </button>
              );
            })}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          {CAMPOS_MOTORISTA.map((c) => {
            const chave = c.chave + sufixo;
            return (
              <Input
                key={chave}
                label={c.label}
                type={c.data ? "date" : "number"}
                step={c.data ? undefined : "0.01"}
                placeholder={c.data ? undefined : "0,00"}
                value={form[chave]}
                onChange={(e) => set(chave, e.target.value)}
              />
            );
          })}
        </div>

        <div className="mt-4">
          <CartaoSaldo titulo={lado === "principal" ? "Saldo · Principal" : "Saldo · Complementar"} saldo={saldoDoLado(form, sufixo)} />
        </div>
      </SecaoModal>
    </>
  );
}
