"use client";
import { X } from "lucide-react";
import { DestinatarioBloco } from "./DestinatarioBloco";
import { EditarEntregaCampos } from "./EditarEntregaCampos";
import { PainelFinanceiro } from "./PainelFinanceiro";
import { EditForm, SetCampo } from "./partes";

type Props = {
  open: boolean;
  onClose: () => void;
  onSalvar: () => void;
  saving: boolean;
  entrega: any;
  editForm: EditForm;
  set: SetCampo;
  motoristas: any[];
  veiculos: any[];
  isAdmin: boolean;
  showComplFields: boolean;
  setShowComplFields: (v: boolean) => void;
};

// Modal "Editar Entrega". Em lg+ são duas áreas lado a lado (campos à esquerda,
// financeiro à direita) para caber numa tela 1440x900. Abaixo de lg vira uma coluna
// só, com a rolagem normal do modal.
export function EditarEntregaModal(props: Props) {
  const { open, onClose, entrega, editForm, set, isAdmin } = props;
  if (!open) return null;

  const numerosNF = (entrega?.notas || []).map((n: any) => n.numero).filter(Boolean).join(", ");

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      style={{ background: "rgba(15,23,42,0.6)", backdropFilter: "blur(4px)" }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="w-full max-w-[95vw] lg:w-[1360px] flex flex-col lg:flex-row rounded-t-2xl sm:rounded-2xl max-h-[95vh] lg:max-h-[92vh] overflow-y-auto lg:overflow-hidden shadow-2xl animate-fadeIn"
        style={{ background: "var(--surface)", border: "1px solid var(--border)" }}
      >
        {/* Esquerda: dados da entrega */}
        <div className="flex-1 min-w-0 flex flex-col lg:min-h-0 lg:overflow-hidden">
          <div className="h-[3px] flex-shrink-0" style={{ background: "var(--accent)" }} />
          <div className="flex items-start justify-between gap-3 px-5 sm:px-7 pt-5 pb-4 flex-shrink-0" style={{ borderBottom: "1px solid var(--border)" }}>
            <div className="min-w-0">
              <h2 className="font-head text-lg font-bold tracking-tight">Editar Entrega</h2>
              <p className="text-xs mt-0.5 truncate" style={{ color: "var(--text3)" }}>
                {numerosNF ? `NF(s) ${numerosNF} · ` : ""}{editForm.razaoSocial || "Sem razão social"}
              </p>
            </div>
            {/* Em telas menores o X do painel direito fica lá embaixo; este aqui fecha de cima */}
            <button type="button" onClick={onClose} className="lg:hidden p-1.5 rounded-lg flex-shrink-0" style={{ background: "var(--surface2)", color: "var(--text2)" }}>
              <X size={16} />
            </button>
          </div>
          <div className="px-5 sm:px-7 py-5 lg:flex-1 lg:overflow-y-auto lg:min-h-0">
            <DestinatarioBloco editForm={editForm} set={set} isAdmin={isAdmin} />
            <EditarEntregaCampos
              editForm={editForm}
              set={set}
              motoristas={props.motoristas}
              veiculos={props.veiculos}
              showComplFields={props.showComplFields}
              setShowComplFields={props.setShowComplFields}
            />
          </div>
        </div>

        {/* Direita: valores e financeiro */}
        <PainelFinanceiro
          editForm={editForm}
          set={set}
          motoristas={props.motoristas}
          showComplFields={props.showComplFields}
          saving={props.saving}
          onFechar={onClose}
          onSalvar={props.onSalvar}
        />
      </div>
    </div>
  );
}
