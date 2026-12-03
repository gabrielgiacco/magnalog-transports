"use client";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { CheckSquare, Square } from "lucide-react";
import { Button, Modal } from "@/components/ui";

/**
 * Marca quais produtos da avaria uma NFD devolve. A NFD traz codigo e
 * descricao do cliente, por isso os itens dela aparecem so como referencia.
 */
export function VincularNfdModal({ avariaId, nfd, produtos, onClose, onSalvo, aviso }: {
  avariaId: string;
  nfd: any | null;
  produtos: any[];
  onClose: () => void;
  onSalvo: () => void;
  aviso?: string;
}) {
  const [marcados, setMarcados] = useState<string[]>([]);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => { setMarcados(nfd?.produtoIds || []); }, [nfd]);

  if (!nfd) return null;

  const alternar = (id: string) =>
    setMarcados((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));

  const salvar = async () => {
    setSalvando(true);
    try {
      const r = await fetch(`/api/avarias/${avariaId}/devolucao`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ devolucaoId: nfd.id, produtoIds: marcados }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      toast.success(`NF ${nfd.numero}: ${marcados.length} produto(s) vinculado(s)`);
      onSalvo();
    } catch (e: any) {
      toast.error(e.message || "Erro ao vincular");
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Modal open={!!nfd} onClose={onClose} title={`A que produtos se refere a NF ${nfd.numero}?`} size="lg">
      <div className="space-y-4">
        {aviso && <div className="text-xs" style={{ color: "var(--text3)" }}>{aviso}</div>}

        <div className="rounded-lg overflow-hidden" style={{ border: "1px solid var(--border)" }}>
          <div className="px-3 py-2 text-[10px] font-mono uppercase font-bold" style={{ background: "var(--surface2)", color: "var(--text3)" }}>
            Itens da NFD (código e descrição do cliente)
          </div>
          {(nfd.produtos || []).length === 0
            ? <div className="px-3 py-2 text-xs" style={{ color: "var(--text3)" }}>Sem itens no XML</div>
            : (nfd.produtos || []).map((i: any, k: number) => (
              <div key={k} className="px-3 py-1.5 text-xs flex gap-3" style={{ borderTop: "1px solid var(--border)" }}>
                <span className="font-mono text-slate-400 shrink-0">{i.codigoProduto}</span>
                <span className="flex-1 min-w-0 truncate">{i.descricao}</span>
                <span className="font-mono shrink-0">{i.quantidade} {i.unidade}</span>
              </div>
            ))}
        </div>

        <div className="rounded-lg overflow-hidden" style={{ border: "1px solid var(--border)" }}>
          <div className="px-3 py-2 text-[10px] font-mono uppercase font-bold" style={{ background: "var(--surface2)", color: "var(--text3)" }}>
            Produtos da avaria — marque os que esta NFD devolve
          </div>
          {produtos.map((p) => {
            const marcado = marcados.includes(p.id);
            const outras = (p.nfds || []).filter((n: any) => n.id !== nfd.id);
            return (
              <button key={p.id} onClick={() => alternar(p.id)}
                className="w-full text-left px-3 py-2 text-xs flex items-center gap-3 hover:bg-slate-50/5"
                style={{ borderTop: "1px solid var(--border)" }}>
                {marcado ? <CheckSquare size={16} className="text-orange-500 shrink-0" /> : <Square size={16} className="text-slate-400 shrink-0" />}
                <span className="flex-1 min-w-0">
                  <span className="font-medium block truncate">{p.descricao}</span>
                  <span className="text-[10px] font-mono text-slate-400">Cód: {p.codigoProduto} · {p.quantidadeAvaria} cx</span>
                </span>
                {outras.length > 0 && (
                  <span className="text-[10px] font-mono shrink-0" style={{ color: "#3b82f6" }}>
                    já em NF {outras.map((n: any) => n.numero).join(", ")}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex justify-end gap-3 mt-6 pt-4" style={{ borderTop: "1px solid var(--border)" }}>
        <Button variant="ghost" onClick={onClose}>Vincular depois</Button>
        <Button onClick={salvar} loading={salvando}>Salvar vínculo</Button>
      </div>
    </Modal>
  );
}
