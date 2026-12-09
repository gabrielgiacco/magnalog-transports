"use client";
import { Input, Select } from "@/components/ui";
import { ModalLargo, SecaoModal, BotoesModal } from "@/components/ui/ModalLargo";
import { calcularSaldoMotorista } from "@/lib/saldo-motorista";
import { formatCurrency } from "@/lib/utils";

// Modal "Fechar Acerto do Terceiro" da aba de acertos de motoristas. Campos à esquerda
// em seções; painel à direita com os valores e o saldo ao vivo (mesma fórmula de
// src/lib/saldo-motorista.ts usada em entregas, rotas e financeiro).

export type AcertoForm = {
  valorMotorista: string;
  valorSaida: string;
  valorDescarga: string;
  adiantamentoMotorista: string;
  dataAdiantamento: string;
  descontosMotorista: string;
  dataPagamentoSaldo: string;
  statusCanhoto: string;
  dataFrete: string;
};

type Props = {
  open: boolean;
  onClose: () => void;
  form: AcertoForm;
  onChange: (campo: keyof AcertoForm, valor: string) => void;
  onSalvar: () => void;
  salvando: boolean;
};

const num = (s: string) => parseFloat(s) || 0;

export function EditarAcertoModal({ open, onClose, form, onChange, onSalvar, salvando }: Props) {
  const valorCombinado = num(form.valorMotorista);
  const valorSaida = num(form.valorSaida);
  const adiantamento = num(form.adiantamentoMotorista);
  const desconto = num(form.descontosMotorista);
  const saldo = calcularSaldoMotorista({
    valorMotorista: valorCombinado,
    valorSaida,
    adiantamentoMotorista: adiantamento,
    descontosMotorista: desconto,
  });

  return (
    <ModalLargo
      open={open}
      onClose={onClose}
      titulo="Fechar Acerto do Terceiro"
      rodape={<BotoesModal onCancelar={onClose} onSalvar={onSalvar} salvando={salvando} rotulo="Salvar Acerto" />}
      painel={{
        titulo: "Resumo do acerto",
        conteudo: (
          <div className="space-y-3">
            <LinhaResumo rotulo="Valor combinado (frete)" valor={valorCombinado} />
            <LinhaResumo rotulo="(-) Vales / Saída (pedágio)" valor={valorSaida} />
            <LinhaResumo rotulo="(-) Adiantamento" valor={adiantamento} />
            <LinhaResumo rotulo="(-) Desconto falta" valor={desconto} />

            <div
              className="mt-4 p-4 rounded-xl"
              style={{ background: "rgba(244,63,94,.08)", border: "1px solid rgba(244,63,94,.25)" }}
            >
              <div className="text-[11px] uppercase font-bold tracking-widest" style={{ color: "var(--text2)" }}>
                Saldo restante calculado
              </div>
              <div className="font-head text-3xl font-black mt-1" style={{ color: saldo > 0 ? "#e11d48" : "#10b981" }}>
                {formatCurrency(saldo)}
              </div>
              <div className="text-[10px] mt-2 font-mono" style={{ color: "var(--text3)" }}>
                Saldo = Combinado − Saída − Adiantamento − Desconto
              </div>
              <div className="text-[10px] mt-1" style={{ color: "var(--text3)" }}>
                A descarga não entra no saldo: é reembolso da Magna Log.
              </div>
            </div>

            <div className="pt-2">
              <Input label="Data Pgto Quitação" type="date" value={form.dataPagamentoSaldo} onChange={(e) => onChange("dataPagamentoSaldo", e.target.value)} />
            </div>
          </div>
        ),
      }}
    >
      <SecaoModal titulo="Data do frete">
        <div className="max-w-sm">
          <Input label="Data da Rota / Entrega" type="date" value={form.dataFrete} onChange={(e) => onChange("dataFrete", e.target.value)} />
        </div>
      </SecaoModal>

      <SecaoModal titulo="Valores do frete">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Input label="Valor Combinado (Frete)" type="number" step="0.01" value={form.valorMotorista} onChange={(e) => onChange("valorMotorista", e.target.value)} />
          <Input label="Vales / Saída (Pedágio)" type="number" step="0.01" value={form.valorSaida} onChange={(e) => onChange("valorSaida", e.target.value)} />
          <Input label="Descarga" type="number" step="0.01" value={form.valorDescarga} onChange={(e) => onChange("valorDescarga", e.target.value)} />
        </div>
      </SecaoModal>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <SecaoModal titulo="Adiantamento">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="R$ Adiantado" type="number" step="0.01" value={form.adiantamentoMotorista} onChange={(e) => onChange("adiantamentoMotorista", e.target.value)} />
            <Input label="Data de Liberação" type="date" value={form.dataAdiantamento} onChange={(e) => onChange("dataAdiantamento", e.target.value)} />
          </div>
        </SecaoModal>

        <SecaoModal titulo="Avarias / Controle">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select label="Status do Canhoto NF" value={form.statusCanhoto} onChange={(e) => onChange("statusCanhoto", e.target.value)}>
              <option value="PENDENTE">Pendente</option>
              <option value="RECEBIDO">Recebido Assinado</option>
              <option value="COM_RESSALVA">Com Ressalva</option>
            </Select>
            <Input label="R$ Desconto Falta" type="number" step="0.01" value={form.descontosMotorista} onChange={(e) => onChange("descontosMotorista", e.target.value)} />
          </div>
        </SecaoModal>
      </div>
    </ModalLargo>
  );
}

function LinhaResumo({ rotulo, valor }: { rotulo: string; valor: number }) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm py-1.5" style={{ borderBottom: "1px dashed var(--border)" }}>
      <span style={{ color: "var(--text2)" }}>{rotulo}</span>
      <span className="font-mono font-semibold" style={{ color: "var(--text)" }}>{formatCurrency(valor)}</span>
    </div>
  );
}
