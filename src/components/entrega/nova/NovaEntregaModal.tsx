"use client";
import { BotoesModal, ModalLargo } from "@/components/ui/ModalLargo";
import { NovaEntregaCampos } from "./NovaEntregaCampos";
import { NovaEntregaPainel } from "./NovaEntregaPainel";

type Props = {
  open: boolean;
  /** X e clique fora: zera o formulário e fecha */
  onFechar: () => void;
  /** Botão Cancelar: só fecha (sem zerar, como antes) */
  onCancelar: () => void;
  onSalvar: () => void;
  saving: boolean;
  form: Record<string, string>;
  set: (k: string, v: string) => void;
  motoristas: { id: string; nome: string }[];
  veiculos: { id: string; placa: string; tipo: string }[];
  showComplFields: boolean;
  setShowComplFields: (v: boolean) => void;
};

// Modal "Nova Entrega" no padrão do modal largo: campos à esquerda, valores e financeiro à direita
export function NovaEntregaModal(p: Props) {
  return (
    <ModalLargo
      open={p.open}
      onClose={p.onFechar}
      titulo="Nova Entrega"
      painel={{
        titulo: "Valores e financeiro",
        conteudo: (
          <NovaEntregaPainel form={p.form} set={p.set} motoristas={p.motoristas} showComplFields={p.showComplFields} />
        ),
      }}
      rodape={<BotoesModal onCancelar={p.onCancelar} onSalvar={p.onSalvar} salvando={p.saving} rotulo="Criar Entrega" />}
    >
      <NovaEntregaCampos
        form={p.form}
        set={p.set}
        motoristas={p.motoristas}
        veiculos={p.veiculos}
        showComplFields={p.showComplFields}
        setShowComplFields={p.setShowComplFields}
      />
    </ModalLargo>
  );
}
