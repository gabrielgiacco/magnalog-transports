"use client";
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Trash2 } from "lucide-react";
import { Button, Modal } from "@/components/ui";
import { ComboboxOption, ComboboxPesquisa } from "@/components/ui/ComboboxPesquisa";

type Regra = { id: string; clienteCnpjRaiz: string; clienteNome: string | null; fornecedorCnpj: string; tipo: string; n: number | null; alturaMaxCm: number | null };

const DESCRICAO: Record<string, string> = {
  NENHUMA: "Norma cheia da planilha",
  ALTURA_MENOS_N: "Tira camadas da norma",
  ALTURA_MAX_CM: "Limite de altura do palete",
};

const campo = "px-2 py-1.5 rounded-lg text-sm border w-full";
const estilo = { background: "var(--surface2)", borderColor: "var(--border)", color: "var(--text)" };

/**
 * Regras por cliente (valem para todas as filiais, pela raiz do CNPJ) e a
 * altura do palete vazio usada no calculo por altura. So admin grava.
 */
export function RegrasPaletizacao({ open, onClose, clientes, fornecedores, podeEditar }: {
  open: boolean; onClose: () => void; clientes: ComboboxOption[]; fornecedores: ComboboxOption[]; podeEditar: boolean;
}) {
  const [regras, setRegras] = useState<Regra[]>([]);
  const [palete, setPalete] = useState(15);
  const [cliente, setCliente] = useState("");
  const [fornecedor, setFornecedor] = useState("");
  const [tipo, setTipo] = useState("ALTURA_MAX_CM");
  const [valor, setValor] = useState("");
  const [salvando, setSalvando] = useState(false);

  const carregar = useCallback(() => {
    fetch("/api/normas-paletizacao/regras").then((r) => r.json()).then((d) => {
      setRegras(d.regras || []);
      setPalete(d.alturaPaleteVazioCm ?? 15);
    }).catch(() => toast.error("Erro ao carregar as regras"));
  }, []);

  useEffect(() => { if (open) carregar(); }, [open, carregar]);

  const enviar = async (corpo: object, ok: string) => {
    setSalvando(true);
    try {
      const r = await fetch("/api/normas-paletizacao/regras", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      toast.success(ok);
      carregar();
      return true;
    } catch (e: any) {
      toast.error(e.message || "Erro ao salvar");
      return false;
    } finally {
      setSalvando(false);
    }
  };

  const salvarRegra = async () => {
    const nome = clientes.find((c) => c.value === cliente)?.label || null;
    const salvo = await enviar({
      clienteCnpj: cliente, clienteNome: nome, fornecedorCnpj: fornecedor, tipo,
      n: tipo === "ALTURA_MENOS_N" ? valor : null, alturaMaxCm: tipo === "ALTURA_MAX_CM" ? valor : null,
    }, "Regra salva");
    if (salvo) { setCliente(""); setFornecedor(""); setValor(""); }
  };

  const excluir = async (id: string) => {
    const r = await fetch(`/api/normas-paletizacao/regras?id=${id}`, { method: "DELETE" });
    if (r.ok) { toast.success("Regra removida"); carregar(); } else toast.error("Erro ao remover");
  };

  const nomeFornecedor = (cnpj: string) => (cnpj ? fornecedores.find((f) => f.value === cnpj)?.label || cnpj : "Todos os fornecedores");
  const textoRegra = (r: Regra) => r.tipo === "ALTURA_MENOS_N" ? `altura − ${r.n} camada(s)` : r.tipo === "ALTURA_MAX_CM" ? `palete até ${r.alturaMaxCm} cm` : "norma cheia";

  return (
    <Modal open={open} onClose={onClose} title="Regras de paletização por cliente" size="lg">
      <div className="space-y-5">
        <div className="text-xs" style={{ color: "var(--text3)" }}>
          A regra vale para todas as filiais do cliente (mesma raiz de CNPJ). Uma regra de fornecedor específico vence a regra geral do cliente.
        </div>

        <div className="space-y-2">
          {regras.length === 0 && <div className="text-xs" style={{ color: "var(--text3)" }}>Nenhuma regra: todo cliente recebe a norma cheia da planilha.</div>}
          {regras.map((r) => (
            <div key={r.id} className="flex items-center gap-3 rounded-lg border px-3 py-2 text-sm" style={{ borderColor: "var(--border)" }}>
              <div className="flex-1">
                <div className="font-semibold">{r.clienteNome || r.clienteCnpjRaiz} <span className="text-[10px] font-mono opacity-60">raiz {r.clienteCnpjRaiz}</span></div>
                <div className="text-xs" style={{ color: "var(--text3)" }}>{nomeFornecedor(r.fornecedorCnpj)} · <b className="text-orange-300">{textoRegra(r)}</b></div>
              </div>
              {podeEditar && <button className="text-red-400 hover:text-red-300" onClick={() => excluir(r.id)} title="Remover"><Trash2 size={15} /></button>}
            </div>
          ))}
        </div>

        {podeEditar && (
          <div className="rounded-xl border p-4 space-y-3" style={{ borderColor: "var(--border)" }}>
            <div className="text-sm font-semibold">Nova regra (ou substituir a do mesmo cliente + fornecedor)</div>
            <div className="grid md:grid-cols-2 gap-3">
              <ComboboxPesquisa label="Cliente" options={clientes} value={cliente} onChange={setCliente} />
              <ComboboxPesquisa label="Fornecedor (vazio = todos)" options={fornecedores} value={fornecedor} onChange={setFornecedor} />
            </div>
            <div className="grid md:grid-cols-2 gap-3">
              <label className="text-[11px] flex flex-col gap-1" style={{ color: "var(--text3)" }}>
                Tipo
                <select className={campo} style={estilo} value={tipo} onChange={(e) => setTipo(e.target.value)}>
                  {Object.keys(DESCRICAO).map((t) => <option key={t} value={t}>{DESCRICAO[t]}</option>)}
                </select>
              </label>
              {tipo !== "NENHUMA" && (
                <label className="text-[11px] flex flex-col gap-1" style={{ color: "var(--text3)" }}>
                  {tipo === "ALTURA_MENOS_N" ? "Quantas camadas tirar" : "Altura máxima do palete (cm, com o palete)"}
                  <input type="number" className={campo} style={estilo} value={valor} onChange={(e) => setValor(e.target.value)} placeholder={tipo === "ALTURA_MENOS_N" ? "1" : "150"} />
                </label>
              )}
            </div>
            <div className="flex justify-end">
              <Button loading={salvando} disabled={!cliente || (tipo !== "NENHUMA" && !valor)} onClick={salvarRegra}>Salvar regra</Button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-end gap-3 rounded-xl border p-4" style={{ borderColor: "var(--border)" }}>
          <label className="text-[11px] flex flex-col gap-1" style={{ color: "var(--text3)" }}>
            Altura do palete vazio (cm)
            <input type="number" className={`${campo} w-28`} style={estilo} value={palete} disabled={!podeEditar} onChange={(e) => setPalete(Number(e.target.value))} />
          </label>
          <div className="text-xs flex-1" style={{ color: "var(--text3)" }}>
            Usada no limite de altura: camadas = (limite − palete) ÷ altura da caixa empilhada. PBR = 15 cm.
          </div>
          {podeEditar && <Button variant="ghost" loading={salvando} onClick={() => enviar({ alturaPaleteVazioCm: palete }, "Altura do palete salva")}>Salvar</Button>}
        </div>
      </div>
    </Modal>
  );
}
