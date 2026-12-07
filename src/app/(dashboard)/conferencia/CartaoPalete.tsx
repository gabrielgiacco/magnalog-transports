"use client";
import { useState } from "react";
import { Check, Minus, Plus } from "lucide-react";
import { emCaixas, emPaletes, textoDiferenca, textoPaletes } from "@/lib/conferencia-palete";
import type { ItemConf } from "./tipos";

export type SalvarItem = { qtdConferida: number; qtdAvaria: number; conferido: boolean };

const campo = "h-12 w-full px-3 rounded-lg text-lg font-bold text-center outline-none";
const estiloCampo = { background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" };

/**
 * Um produto de uma NF na conferencia por palete. O normal e um toque em
 * "Tudo certo"; "Diferente" abre para informar paletes cheios, ponta e avaria.
 */
export function CartaoPalete({ item, salvando, onSalvar }: {
  item: ItemConf; salvando: boolean; onSalvar: (d: SalvarItem) => void;
}) {
  const esperado = item.qtdEsperada ?? 0;
  const norma = item.porPalete ?? null;
  const [aberto, setAberto] = useState(false);
  const inicial = emPaletes(item.conferido ? item.qtdConferida : esperado, norma);
  const [paletes, setPaletes] = useState(inicial.paletes);
  const [ponta, setPonta] = useState(String(inicial.ponta));
  const [avaria, setAvaria] = useState(String(item.qtdAvaria || 0));

  const abrir = () => {
    const v = emPaletes(item.conferido ? item.qtdConferida : esperado, norma);
    setPaletes(v.paletes); setPonta(String(v.ponta)); setAvaria(String(item.qtdAvaria || 0)); setAberto(true);
  };
  const salvar = () => {
    const qtd = emCaixas({ paletes, ponta: Number(ponta) || 0 }, norma);
    onSalvar({ qtdConferida: qtd, qtdAvaria: Math.min(Number(avaria) || 0, qtd), conferido: true });
    setAberto(false);
  };
  const diferenca = item.conferido ? textoDiferenca(item.qtdConferida, esperado, norma) : null;

  return (
    <div className="rounded-xl p-3 space-y-2" style={{
      background: "var(--surface)",
      border: `1px solid ${item.conferido ? (diferenca || item.qtdAvaria ? "#f59e0b" : "#10b981") : "var(--border)"}`,
    }}>
      <div>
        <div className="font-bold text-sm leading-snug" style={{ color: "var(--text)" }}>{item.descricao}</div>
        <div className="text-xs" style={{ color: "var(--text3)" }}>NF {item.nfNumero} · cód. {item.codigoProduto}</div>
      </div>
      <div className="text-sm" style={{ color: "var(--text2)" }}>
        Esperado: <b style={{ color: "var(--text)" }}>{textoPaletes(esperado, norma)}</b>
        {norma ? <span className="text-xs" style={{ color: "var(--text3)" }}> · {norma} cx/palete</span>
          : <span className="text-xs text-amber-500"> · sem norma, contar caixas</span>}
      </div>

      {aberto ? (
        <div className="space-y-2 pt-1">
          {norma ? (
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs space-y-1" style={{ color: "var(--text2)" }}>
                <span>Paletes cheios</span>
                <div className="flex items-center gap-1">
                  <button type="button" className="h-12 w-12 rounded-lg flex items-center justify-center" style={estiloCampo}
                    onClick={() => setPaletes((p) => Math.max(0, p - 1))}><Minus size={18} /></button>
                  <div className={`${campo} flex items-center justify-center`} style={estiloCampo}>{paletes}</div>
                  <button type="button" className="h-12 w-12 rounded-lg flex items-center justify-center" style={estiloCampo}
                    onClick={() => setPaletes((p) => p + 1)}><Plus size={18} /></button>
                </div>
              </label>
              <label className="text-xs space-y-1" style={{ color: "var(--text2)" }}>
                <span>Caixas da ponta</span>
                <input type="number" inputMode="numeric" min={0} value={ponta} onChange={(e) => setPonta(e.target.value)}
                  className={campo} style={estiloCampo} />
              </label>
            </div>
          ) : (
            <label className="text-xs space-y-1 block" style={{ color: "var(--text2)" }}>
              <span>Caixas contadas</span>
              <input type="number" inputMode="numeric" min={0} value={ponta} onChange={(e) => setPonta(e.target.value)}
                className={campo} style={estiloCampo} />
            </label>
          )}
          <label className="text-xs space-y-1 block" style={{ color: "var(--text2)" }}>
            <span>Caixas avariadas (se tiver)</span>
            <input type="number" inputMode="numeric" min={0} value={avaria} onChange={(e) => setAvaria(e.target.value)}
              className={campo} style={estiloCampo} />
          </label>
          <div className="flex gap-2">
            <button type="button" className="flex-1 h-12 rounded-lg font-semibold" style={estiloCampo} onClick={() => setAberto(false)}>Cancelar</button>
            <button type="button" disabled={salvando} className="flex-1 h-12 rounded-lg font-bold text-white disabled:opacity-50"
              style={{ background: "var(--accent)" }} onClick={salvar}>Salvar</button>
          </div>
        </div>
      ) : item.conferido ? (
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-bold" style={{ color: diferenca || item.qtdAvaria ? "#f59e0b" : "#10b981" }}>
            ✓ Conferido{diferenca ? ` — ${diferenca}` : ""}{item.qtdAvaria ? ` · ${item.qtdAvaria} cx avariada(s)` : ""}
          </span>
          <button type="button" className="text-sm underline shrink-0" style={{ color: "var(--text2)" }} onClick={abrir}>Ajustar</button>
        </div>
      ) : (
        <div className="flex gap-2">
          <button type="button" disabled={salvando} className="flex-[2] h-12 rounded-lg font-bold text-white flex items-center justify-center gap-1.5 disabled:opacity-50"
            style={{ background: "#10b981" }}
            onClick={() => onSalvar({ qtdConferida: esperado, qtdAvaria: 0, conferido: true })}>
            <Check size={18} /> Tudo certo
          </button>
          <button type="button" className="flex-1 h-12 rounded-lg font-semibold" style={estiloCampo} onClick={abrir}>Diferente</button>
        </div>
      )}
    </div>
  );
}
