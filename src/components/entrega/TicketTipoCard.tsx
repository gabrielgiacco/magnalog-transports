"use client";

import { AlertTriangle, Plus, X } from "lucide-react";
import { Input } from "@/components/ui";
import type { Aliquotas, DescargaBreakdown, TipoTicket } from "@/lib/ticket-calc";
import { moeda } from "@/lib/ticket-html";

export type Sugestao = {
  tipo: TipoTicket;
  label: string;
  valor: number;
  observacoes: string;
  semTabela: boolean;
  detalhe: string;
  valorBase?: number;
  /** A entrega mostra que houve a cobrança: aparece já marcada. */
  certo: boolean;
};

/** visivel: certo ou adicionado à mão; os demais ficam em "Adicionar cobrança". */
export type Selecionado = { marcado: boolean; visivel: boolean; valor: string; observacoes: string; valorBase: string };

interface Props {
  s: Sugestao;
  st: Selecionado;
  aliquotas: Aliquotas;
  descargaBreakdown: DescargaBreakdown | null;
  onChange: (patch: Partial<Selecionado>) => void;
}

export function TicketTipoCard({ s, st, aliquotas, descargaBreakdown, onChange }: Props) {
  return (
    <div
      className="rounded-xl p-3"
      style={{
        background: st.marcado ? "rgba(26,92,219,.06)" : "var(--surface2)",
        border: `1px solid ${st.marcado ? "rgba(26,92,219,.3)" : "var(--border)"}`,
      }}
    >
      <div className="flex items-center gap-2">
        <label className="flex items-center gap-2 cursor-pointer select-none flex-1 min-w-0">
          <input
            type="checkbox"
            checked={st.marcado}
            onChange={(e) => onChange({ marcado: e.target.checked })}
            className="accent-blue-600 w-4 h-4"
          />
          <span className="text-sm font-bold flex-1">{s.label}</span>
          <span className="text-xs font-mono" style={{ color: "var(--text3)" }}>
            {s.detalhe}
          </span>
        </label>
        {/* So o que foi adicionado a mao pode sair da lista; o que o sistema achou so desmarca */}
        {!s.certo && (
          <button type="button" onClick={() => onChange({ visivel: false, marcado: false })}
            title="Tirar da lista" className="p-1 rounded hover:opacity-70" style={{ color: "var(--text3)" }}>
            <X size={14} />
          </button>
        )}
      </div>

      {!s.certo && (
        <div className="text-[11px] mt-1" style={{ color: "var(--text3)" }}>
          Adicionado à mão — o sistema não registrou essa cobrança na entrega.
        </div>
      )}

      {st.marcado && (
        <div className="mt-3 space-y-2">
          {s.semTabela && (
            <div className="text-[11px] flex items-center gap-1.5" style={{ color: "#d97706" }}>
              <AlertTriangle size={12} /> Sem valor cadastrado — confira antes de enviar.
            </div>
          )}

          {s.tipo === "DESCARGA" ? (
            <>
              <Input
                label="Valor da descarga (base, sem impostos)"
                value={st.valorBase}
                onChange={(e) => onChange({ valorBase: e.target.value })}
                placeholder="0,00"
              />
              {descargaBreakdown && (
                <div className="rounded-lg p-2 text-[11px] font-mono" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
                  {[
                    ["IRPJ", aliquotas.irpj, descargaBreakdown.irpj],
                    ["CSLL", aliquotas.csll, descargaBreakdown.csll],
                    ["COFINS", aliquotas.cofins, descargaBreakdown.cofins],
                    ["PIS", aliquotas.pis, descargaBreakdown.pis],
                    ["ISS", aliquotas.iss, descargaBreakdown.iss],
                  ].map(([nome, aliq, val]) => (
                    <div key={String(nome)} className="flex justify-between" style={{ color: "var(--text2)" }}>
                      <span>
                        {nome} {Number(aliq).toFixed(2).replace(".", ",")}%
                      </span>
                      <span>{moeda(Number(val))}</span>
                    </div>
                  ))}
                  <div className="flex justify-between font-bold pt-1 mt-1" style={{ borderTop: "1px solid var(--border)" }}>
                    <span>Total a pagar</span>
                    <span style={{ color: "var(--accent)" }}>{moeda(descargaBreakdown.total)}</span>
                  </div>
                </div>
              )}
            </>
          ) : (
            <Input
              label="Valor (R$)"
              value={st.valor}
              onChange={(e) => onChange({ valor: e.target.value })}
              placeholder="0,00"
            />
          )}

          <Input
            label="Observações"
            value={st.observacoes}
            onChange={(e) => onChange({ observacoes: e.target.value })}
          />
        </div>
      )}
    </div>
  );
}

/** Tipos que o sistema não viu na entrega, para incluir o que foi combinado por fora. */
export function AdicionarCobranca({ tipos, onAdicionar }: { tipos: Sugestao[]; onAdicionar: (tipo: TipoTicket) => void }) {
  if (tipos.length === 0) return null;
  return (
    <div className="rounded-xl p-3" style={{ border: "1px dashed var(--border)" }}>
      <div className="text-[11px] mb-2" style={{ color: "var(--text3)" }}>
        Adicionar cobrança (combinado por fora, não registrado na entrega)
      </div>
      <div className="flex flex-wrap gap-2">
        {tipos.map((s) => (
          <button key={s.tipo} type="button" onClick={() => onAdicionar(s.tipo)}
            className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg hover:opacity-80"
            style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text2)" }}>
            <Plus size={12} /> {s.label}
          </button>
        ))}
      </div>
    </div>
  );
}
