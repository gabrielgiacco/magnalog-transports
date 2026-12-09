"use client";
import { useState } from "react";
import { Lock } from "lucide-react";
import { Input } from "@/components/ui";
import { EditForm, Secao, SetCampo, formatCep } from "./partes";

const VERMELHO = "#d92027";

// Destinatário vem do XML da NF. Fica travado; só ADMIN pode liberar a edição.
// A regra de verdade está no servidor (PUT /api/entregas/[id]); isto é só a UI.
export function DestinatarioBloco({ editForm, set, isAdmin }: { editForm: EditForm; set: SetCampo; isAdmin: boolean }) {
  const [liberado, setLiberado] = useState(false);
  const editando = isAdmin && liberado;

  const endereco = [
    editForm.endereco,
    editForm.bairro,
    [editForm.cidade, editForm.uf].filter(Boolean).join("/"),
    formatCep(editForm.cep),
  ].filter(Boolean).join(" · ");

  const etiqueta = editando ? (
    <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: VERMELHO }}>editando como admin</span>
  ) : (
    <span className="text-[10px] uppercase tracking-widest" style={{ color: "var(--text3)" }}>vem do XML da NF · só leitura</span>
  );

  return (
    <Secao titulo="Destinatário" direita={etiqueta}>
      {editando ? (
        <div className="rounded-xl p-3" style={{ border: "1px solid rgba(217,32,39,.35)", background: "rgba(217,32,39,.04)" }}>
          <div className="flex items-start justify-between gap-3 mb-3">
            <p className="text-xs" style={{ color: VERMELHO }}>
              Edição liberada pelo admin. Esses dados vieram do XML da NF; a alteração fica registrada na auditoria.
            </p>
            <button type="button" onClick={() => setLiberado(false)} className="text-xs font-semibold flex-shrink-0 hover:underline" style={{ color: "var(--text2)" }}>
              Bloquear
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr] gap-3">
            <Input label="Razão social" value={editForm.razaoSocial} onChange={(e) => set("razaoSocial", e.target.value)} />
            <Input label="CEP" value={editForm.cep} onChange={(e) => set("cep", e.target.value)} />
            <Input label="UF" value={editForm.uf} maxLength={2} onChange={(e) => set("uf", e.target.value)} />
            <Input label="Endereço" value={editForm.endereco} onChange={(e) => set("endereco", e.target.value)} />
            <Input label="Bairro" value={editForm.bairro} onChange={(e) => set("bairro", e.target.value)} />
            <Input label="Cidade" value={editForm.cidade} onChange={(e) => set("cidade", e.target.value)} />
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-3 rounded-xl p-3" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
          <Lock size={16} className="flex-shrink-0" style={{ color: "var(--text3)" }} />
          <div className="min-w-0 flex-1">
            <div className="font-bold text-sm truncate">{editForm.razaoSocial || "Sem razão social"}</div>
            <div className="text-xs mt-0.5 truncate" style={{ color: "var(--text2)" }}>{endereco || "Sem endereço"}</div>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setLiberado(true)}
              className="text-xs font-semibold px-3 py-1.5 rounded-lg flex-shrink-0 transition-all hover:opacity-80"
              style={{ border: "1px solid rgba(217,32,39,.45)", color: VERMELHO, background: "rgba(217,32,39,.05)" }}
            >
              Liberar edição (admin)
            </button>
          )}
        </div>
      )}
    </Secao>
  );
}
