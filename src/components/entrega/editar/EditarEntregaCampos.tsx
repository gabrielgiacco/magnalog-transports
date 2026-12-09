"use client";
import { Plus } from "lucide-react";
import { ComboboxMotorista, Input, Select, Textarea } from "@/components/ui";
import { STATUS_FLOW } from "./constantes";
import { EditForm, Secao, SetCampo } from "./partes";

type Props = {
  editForm: EditForm;
  set: SetCampo;
  motoristas: any[];
  veiculos: any[];
  showComplFields: boolean;
  setShowComplFields: (v: boolean) => void;
};

function OpcoesCanhoto() {
  return (
    <>
      <option value="PENDENTE">Pendente</option>
      <option value="RECEBIDO">Recebido</option>
      <option value="COM_RESSALVA">Com Ressalva</option>
    </>
  );
}

function OpcoesVeiculo({ veiculos }: { veiculos: any[] }) {
  return (
    <>
      <option value="">Selecionar...</option>
      {veiculos.map((v) => <option key={v.id} value={v.id}>{v.placa} — {v.tipo}</option>)}
    </>
  );
}

// Campos da entrega que não são financeiros: datas, status, motorista/veículo e observações.
// Os financeiros do motorista ficam no PainelFinanceiro (coluna da direita).
export function EditarEntregaCampos({ editForm, set, motoristas, veiculos, showComplFields, setShowComplFields }: Props) {
  // Mesma limpeza que existia no modal antigo: zera os campos do complementar e fecha o bloco
  function removerComplementar() {
    set("motoristaComplId", "");
    set("veiculoComplId", "");
    set("valorMotoristaCompl", "0");
    set("valorSaidaCompl", "0");
    set("adiantamentoMotoristaCompl", "0");
    set("descontosMotoristaCompl", "0");
    set("dataAdiantamentoCompl", "");
    set("dataPagamentoSaldoCompl", "");
    set("statusCanhotoCompl", "PENDENTE");
    setShowComplFields(false);
  }

  return (
    <>
      <Secao titulo="Datas e status">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <Input label="Data chegada" type="date" value={editForm.dataChegada} onChange={(e) => set("dataChegada", e.target.value)} />
          <Input label="Data agendada" type="date" value={editForm.dataAgendada} onChange={(e) => set("dataAgendada", e.target.value)} />
          <Input label="Data entrega" type="date" value={editForm.dataEntrega} onChange={(e) => set("dataEntrega", e.target.value)} />
          <Select label="Status" value={editForm.status} onChange={(e) => set("status", e.target.value)}>
            {STATUS_FLOW.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            <option value="OCORRENCIA">Ocorrência</option>
          </Select>
          <Select label="Status do canhoto" value={editForm.statusCanhoto} onChange={(e) => set("statusCanhoto", e.target.value)}>
            <OpcoesCanhoto />
          </Select>
          <Input label="Qtd paletes" type="number" value={editForm.quantidadePaletes} onChange={(e) => set("quantidadePaletes", e.target.value)} />
        </div>
      </Secao>

      <Secao titulo="Motorista e veículo">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <ComboboxMotorista
            motoristas={motoristas}
            veiculos={veiculos}
            value={editForm.motoristaId}
            onChange={(id) => set("motoristaId", id)}
            onAutoFillVeiculo={(vid) => set("veiculoId", vid)}
          />
          <Select label="Veículo" value={editForm.veiculoId} onChange={(e) => set("veiculoId", e.target.value)}>
            <OpcoesVeiculo veiculos={veiculos} />
          </Select>
          {!showComplFields && (
            <button
              type="button"
              onClick={() => setShowComplFields(true)}
              className="self-end h-[38px] rounded-lg border-2 border-dashed text-xs font-semibold flex items-center justify-center gap-1.5 transition-all hover:opacity-80"
              style={{ borderColor: "var(--border)", color: "var(--accent)" }}
            >
              <Plus size={14} /> Motorista complementar
            </button>
          )}
        </div>

        {showComplFields && (
          <div className="mt-3 rounded-xl p-3" style={{ border: "1px solid rgba(26,92,219,.3)", background: "rgba(26,92,219,.06)" }}>
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-bold uppercase tracking-widest" style={{ color: "var(--accent)" }}>Carga complementar</span>
              <button type="button" onClick={removerComplementar} className="text-xs font-semibold text-red-500 hover:text-red-700">
                Remover
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <ComboboxMotorista
                motoristas={motoristas}
                veiculos={veiculos}
                value={editForm.motoristaComplId}
                onChange={(id) => set("motoristaComplId", id)}
                onAutoFillVeiculo={(vid) => set("veiculoComplId", vid)}
                label="Motorista complementar"
              />
              <Select label="Veículo complementar" value={editForm.veiculoComplId} onChange={(e) => set("veiculoComplId", e.target.value)}>
                <OpcoesVeiculo veiculos={veiculos} />
              </Select>
              <Select label="Status do canhoto compl." value={editForm.statusCanhotoCompl} onChange={(e) => set("statusCanhotoCompl", e.target.value)}>
                <OpcoesCanhoto />
              </Select>
            </div>
          </div>
        )}
      </Secao>

      <Secao titulo="Observações">
        <Textarea rows={2} value={editForm.observacoes} onChange={(e) => set("observacoes", e.target.value)} />
      </Secao>
    </>
  );
}
