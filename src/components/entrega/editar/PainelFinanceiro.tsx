"use client";
import { useState } from "react";
import { X } from "lucide-react";
import { Input } from "@/components/ui";
import { calcularSaldoMotorista } from "@/lib/saldo-motorista";
import { formatCurrency } from "@/lib/utils";
import { EditForm, SetCampo, numeroBR, primeiroNome } from "./partes";

type Lado = "principal" | "compl";
type CampoFin = { chave: string; label: string; data?: boolean };

// Campos do motorista de cada lado. As chaves são as mesmas que o PUT já recebe.
const CAMPOS: Record<Lado, CampoFin[]> = {
  principal: [
    { chave: "valorMotorista", label: "Combinado" },
    { chave: "valorSaida", label: "Pedágio/Saída" },
    { chave: "adiantamentoMotorista", label: "Adiantamento" },
    { chave: "descontosMotorista", label: "Descontos" },
    { chave: "dataAdiantamento", label: "Data adiantamento", data: true },
    { chave: "dataPagamentoSaldo", label: "Pagamento do saldo", data: true },
  ],
  compl: [
    { chave: "valorMotoristaCompl", label: "Combinado" },
    { chave: "valorSaidaCompl", label: "Pedágio/Saída" },
    { chave: "adiantamentoMotoristaCompl", label: "Adiantamento" },
    { chave: "descontosMotoristaCompl", label: "Descontos" },
    { chave: "dataAdiantamentoCompl", label: "Data adiantamento", data: true },
    { chave: "dataPagamentoSaldoCompl", label: "Pagamento do saldo", data: true },
  ],
};

// Saldo ao vivo pela fórmula oficial (descarga não entra: é reembolso da MAGNA LOG)
function calcularLado(editForm: EditForm, lado: Lado) {
  const sufixo = lado === "principal" ? "" : "Compl";
  const num = (k: string) => parseFloat(editForm[k + sufixo]) || 0;
  const valor = num("valorMotorista");
  const adiantamento = num("adiantamentoMotorista");
  const pedagio = num("valorSaida");
  const descontos = num("descontosMotorista");
  const saldo = calcularSaldoMotorista({
    valorMotorista: valor,
    adiantamentoMotorista: adiantamento,
    valorSaida: pedagio,
    descontosMotorista: descontos,
  });
  return { saldo, valor, adiantamento, pedagio, descontos };
}

function CartaoSaldo({ titulo, lado, editForm }: { titulo: string; lado: Lado; editForm: EditForm }) {
  const { saldo, valor, adiantamento, pedagio, descontos } = calcularLado(editForm, lado);
  return (
    <div className="rounded-xl p-4" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
      <div className="text-[10px] font-bold uppercase tracking-widest mb-1" style={{ color: "var(--text3)" }}>{titulo}</div>
      <div className="font-head text-2xl font-black tracking-tight" style={{ color: saldo < 0 ? "#d92027" : "var(--text)" }}>
        {formatCurrency(saldo)}
      </div>
      <div className="text-[11px] mt-1.5 leading-relaxed" style={{ color: "var(--text3)" }}>
        {numeroBR(valor)} − {numeroBR(adiantamento)} adiant. − {numeroBR(pedagio)} pedágio − {numeroBR(descontos)} desc.
      </div>
    </div>
  );
}

type Props = {
  editForm: EditForm;
  set: SetCampo;
  motoristas: any[];
  showComplFields: boolean;
  saving: boolean;
  onFechar: () => void;
  onSalvar: () => void;
};

export function PainelFinanceiro({ editForm, set, motoristas, showComplFields, saving, onFechar, onSalvar }: Props) {
  const [ladoEscolhido, setLadoEscolhido] = useState<Lado>("principal");
  // Sem complementar só o principal aparece, mesmo que o seletor tenha ficado em "compl"
  const lado: Lado = showComplFields ? ladoEscolhido : "principal";

  const nomePrincipal = primeiroNome(motoristas.find((m) => m.id === editForm.motoristaId)?.nome) || "—";
  const nomeCompl = primeiroNome(motoristas.find((m) => m.id === editForm.motoristaComplId)?.nome) || "—";

  return (
    <aside
      className="lg:w-[420px] flex-shrink-0 flex flex-col border-t lg:border-t-0 lg:border-l lg:min-h-0 bg-[#f6f8fc] dark:bg-[#0f1b33]"
      style={{ borderColor: "var(--border)" }}
    >
      <div className="h-[3px] flex-shrink-0" style={{ background: "linear-gradient(90deg, var(--accent), #d92027)" }} />
      <div className="flex items-center justify-between px-5 pt-4 pb-3 flex-shrink-0">
        <h3 className="font-head text-base font-bold tracking-tight">Valores e financeiro</h3>
        <button type="button" onClick={onFechar} className="p-1.5 rounded-lg transition-all hover:opacity-70" style={{ background: "var(--surface2)", color: "var(--text2)" }}>
          <X size={16} />
        </button>
      </div>

      {/* Topo fixo: valores da entrega (não são do motorista) */}
      <div className="grid grid-cols-2 gap-3 px-5 pb-4 flex-shrink-0" style={{ borderBottom: "1px solid var(--border)" }}>
        <Input label="Frete cliente" type="number" step="0.01" value={editForm.valorFrete} onChange={(e) => set("valorFrete", e.target.value)} />
        <Input label="Descarga (reembolso)" type="number" step="0.01" placeholder="0,00" value={editForm.valorDescarga} onChange={(e) => set("valorDescarga", e.target.value)} />
      </div>

      <div className="px-5 py-4 lg:flex-1 lg:overflow-y-auto lg:min-h-0">
        {showComplFields ? (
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
                  {l === "principal" ? `Principal · ${nomePrincipal}` : `Complementar · ${nomeCompl}`}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: "var(--text3)" }}>Motorista principal</div>
        )}

        <div className="grid grid-cols-2 gap-3">
          {CAMPOS[lado].map((c) => (
            <Input
              key={c.chave}
              label={c.label}
              type={c.data ? "date" : "number"}
              step={c.data ? undefined : "0.01"}
              value={editForm[c.chave]}
              onChange={(e) => set(c.chave, e.target.value)}
            />
          ))}
        </div>

        <div className={showComplFields ? "grid grid-cols-2 gap-3 mt-4" : "mt-4"}>
          <CartaoSaldo titulo="Saldo · Principal" lado="principal" editForm={editForm} />
          {showComplFields && <CartaoSaldo titulo="Saldo · Complementar" lado="compl" editForm={editForm} />}
        </div>
      </div>

      <div className="flex justify-end gap-3 px-5 py-4 flex-shrink-0" style={{ borderTop: "1px solid var(--border)" }}>
        <button type="button" onClick={onFechar} className="text-sm font-semibold px-4 py-2 rounded-lg transition-all hover:opacity-80" style={{ background: "var(--surface2)", color: "var(--text2)", border: "1px solid var(--border)" }}>
          Cancelar
        </button>
        <button
          type="button"
          onClick={onSalvar}
          disabled={saving}
          className="text-sm font-semibold px-5 py-2 rounded-lg text-white transition-all hover:opacity-90 disabled:opacity-50"
          style={{ background: "var(--accent)" }}
        >
          {saving ? "Salvando..." : "Salvar alterações"}
        </button>
      </div>
    </aside>
  );
}
