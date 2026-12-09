"use client";
import { Plus } from "lucide-react";
import { ComboboxMotorista, Input, Select, Textarea } from "@/components/ui";
import { SecaoModal } from "@/components/ui/ModalLargo";

type Props = {
  form: Record<string, string>;
  set: (k: string, v: string) => void;
  motoristas: { id: string; nome: string }[];
  veiculos: { id: string; placa: string; tipo: string }[];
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

function OpcoesVeiculo({ veiculos }: { veiculos: { id: string; placa: string; tipo: string }[] }) {
  return (
    <>
      <option value="">Selecionar...</option>
      {veiculos.map((v) => <option key={v.id} value={v.id}>{v.placa} — {v.tipo}</option>)}
    </>
  );
}

// Lado esquerdo do modal "Nova Entrega": destinatário, agenda/motorista e observações.
// Os valores e o financeiro ficam no NovaEntregaPainel (coluna da direita).
export function NovaEntregaCampos({ form, set, motoristas, veiculos, showComplFields, setShowComplFields }: Props) {
  // Mesma limpeza do modal antigo: zera os campos do complementar e fecha o bloco
  function removerComplementar() {
    set("motoristaComplId", "");
    set("veiculoComplId", "");
    set("valorMotoristaCompl", "");
    set("valorSaidaCompl", "");
    set("adiantamentoMotoristaCompl", "");
    set("descontosMotoristaCompl", "");
    set("dataAdiantamentoCompl", "");
    set("dataPagamentoSaldoCompl", "");
    set("statusCanhotoCompl", "PENDENTE");
    setShowComplFields(false);
  }

  return (
    <>
      <SecaoModal titulo="Destinatário">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <Input label="CNPJ *" value={form.cnpj} onChange={(e) => set("cnpj", e.target.value)} placeholder="00.000.000/0000-00" />
          <div className="sm:col-span-2 lg:col-span-2">
            <Input label="Razão Social *" value={form.razaoSocial} onChange={(e) => set("razaoSocial", e.target.value)} />
          </div>
          <div className="sm:col-span-2 lg:col-span-2">
            <Input label="Endereço" value={form.endereco} onChange={(e) => set("endereco", e.target.value)} />
          </div>
          <Input label="Bairro" value={form.bairro} onChange={(e) => set("bairro", e.target.value)} />
          <Input label="Cidade *" value={form.cidade} onChange={(e) => set("cidade", e.target.value)} />
          <Input label="UF" value={form.uf} onChange={(e) => set("uf", e.target.value)} maxLength={2} />
          <Input label="CEP" value={form.cep} onChange={(e) => set("cep", e.target.value)} />
        </div>
      </SecaoModal>

      <SecaoModal titulo="Agenda, motorista e veículo">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <Input label="Data chegada" type="date" value={form.dataChegada} onChange={(e) => set("dataChegada", e.target.value)} />
          <Input label="Data agendada" type="date" value={form.dataAgendada} onChange={(e) => set("dataAgendada", e.target.value)} />
          <Select label="Status do canhoto" value={form.statusCanhoto} onChange={(e) => set("statusCanhoto", e.target.value)}>
            <OpcoesCanhoto />
          </Select>
          <ComboboxMotorista motoristas={motoristas} veiculos={veiculos} value={form.motoristaId} onChange={(id) => set("motoristaId", id)} onAutoFillVeiculo={(vid) => set("veiculoId", vid)} />
          <Select label="Veículo (Auto-completo)" value={form.veiculoId} onChange={(e) => set("veiculoId", e.target.value)}>
            <OpcoesVeiculo veiculos={veiculos} />
          </Select>
          {!showComplFields && (
            <button
              type="button"
              onClick={() => setShowComplFields(true)}
              className="self-end h-[38px] rounded-lg border-2 border-dashed text-xs font-semibold flex items-center justify-center gap-1.5 transition-all hover:opacity-80"
              style={{ borderColor: "var(--border)", color: "var(--accent)" }}
            >
              <Plus size={14} /> Adicionar motorista complementar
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
                value={form.motoristaComplId}
                onChange={(id) => set("motoristaComplId", id)}
                onAutoFillVeiculo={(vid) => set("veiculoComplId", vid)}
                label="Motorista Complementar"
              />
              <Select label="Veículo Complementar" value={form.veiculoComplId} onChange={(e) => set("veiculoComplId", e.target.value)}>
                <OpcoesVeiculo veiculos={veiculos} />
              </Select>
              <Select label="Status do canhoto compl." value={form.statusCanhotoCompl} onChange={(e) => set("statusCanhotoCompl", e.target.value)}>
                <OpcoesCanhoto />
              </Select>
            </div>
          </div>
        )}
      </SecaoModal>

      <SecaoModal titulo="Observações">
        <Textarea rows={2} value={form.observacoes} onChange={(e) => set("observacoes", e.target.value)} />
      </SecaoModal>
    </>
  );
}
