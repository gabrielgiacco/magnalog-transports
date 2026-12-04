"use client";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { CheckSquare, Square } from "lucide-react";
import { Button, Modal } from "@/components/ui";
import { sugerirVinculos } from "@/lib/avaria/casar-nfd";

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

  // Semelhanca entre os itens da NFD (descricao do cliente) e os produtos da avaria
  const sugestoes = useMemo(
    () => (nfd ? sugerirVinculos(nfd.produtos || [], produtos) : []),
    [nfd, produtos],
  );

  // Sem vinculo ainda: ja abre com as sugestoes marcadas, so conferir e salvar
  useEffect(() => {
    if (!nfd) return;
    setMarcados(nfd.produtoIds?.length
      ? nfd.produtoIds
      : sugestoes.map((s) => s.produtoId).filter((x): x is string => !!x));
  }, [nfd, sugestoes]);

  if (!nfd) return null;
  const codigoDe = (id: string) => produtos.find((p) => p.id === id)?.codigoProduto;
  const sugeridoPor = (id: string) => sugestoes.find((s) => s.produtoId === id);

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
            : (nfd.produtos || []).map((i: any, k: number) => {
              const s = sugestoes[k];
              return (
                <div key={k} className="px-3 py-1.5 text-xs" style={{ borderTop: "1px solid var(--border)" }}>
                  <div className="flex gap-3">
                    <span className="font-mono text-slate-400 shrink-0">{i.codigoProduto}</span>
                    <span className="flex-1 min-w-0 truncate">{i.descricao}</span>
                    <span className="font-mono shrink-0">{i.quantidade} {i.unidade}</span>
                  </div>
                  <div className="text-[10px] mt-0.5" style={{ color: s?.produtoId ? (s.confianca === "ALTA" ? "#10b981" : "#eab308") : "var(--text3)" }}>
                    {s?.produtoId
                      ? `↳ parece o ${codigoDe(s.produtoId)}${s.confianca === "ALTA" ? "" : " — conferir"}`
                      : s?.empate ? "↳ parecido com mais de um produto — escolha abaixo" : "↳ nenhum produto parecido"}
                  </div>
                </div>
              );
            })}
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
                {sugeridoPor(p.id) && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0"
                    style={sugeridoPor(p.id)?.confianca === "ALTA"
                      ? { background: "rgba(16,185,129,.12)", color: "#10b981" }
                      : { background: "rgba(234,179,8,.12)", color: "#eab308" }}>
                    sugerido
                  </span>
                )}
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
