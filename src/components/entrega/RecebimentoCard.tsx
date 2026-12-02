"use client";
import { useState } from "react";
import toast from "react-hot-toast";
import { Truck, Pencil } from "lucide-react";
import { Button, Card, Modal } from "@/components/ui";
import { CamposChegada, CHEGADA_VAZIA, type DadosChegada } from "./CamposChegada";

// Quem deixou a carga na Magnalog, gravado por NF (na importacao do XML ou
// aqui). NFs que vieram no mesmo caminhao aparecem juntas num bloco so.
type NotaChegada = {
  id: string;
  numero: string;
  transportadoraChegada?: string | null;
  motoristaChegada?: string | null;
  motoristaCpfChegada?: string | null;
  placaChegada?: string | null;
  conferenteChegada?: string | null;
};

const temChegada = (n: NotaChegada) => !!(n.transportadoraChegada || n.motoristaChegada || n.motoristaCpfChegada || n.placaChegada || n.conferenteChegada);

function Dado({ label, valor, mono }: { label: string; valor?: string | null; mono?: boolean }) {
  return (
    <div>
      <div className="text-[9px] font-mono uppercase tracking-widest text-slate-400 dark:text-neutral-500 mb-0.5">{label}</div>
      <div className={`text-sm font-medium ${mono ? "font-mono text-xs" : ""}`} style={{ color: valor ? "var(--text)" : "var(--text3)" }}>
        {valor || "—"}
      </div>
    </div>
  );
}

export function RecebimentoCard({ notas, readOnly, onSalvo }: { notas: NotaChegada[]; readOnly?: boolean; onSalvo: () => void }) {
  const [aberto, setAberto] = useState(false);
  const [dados, setDados] = useState<DadosChegada>(CHEGADA_VAZIA);
  const [selecionadas, setSelecionadas] = useState<string[]>([]);
  const [salvando, setSalvando] = useState(false);

  if (notas.length === 0) return null;

  // Um grupo por caminhao. NFs mescladas de motoristas diferentes ficam em
  // grupos separados, e cada um edita so as proprias NFs.
  const grupos = new Map<string, { nota: NotaChegada; ids: string[]; numeros: string[] }>();
  for (const n of notas.filter(temChegada)) {
    const chave = [n.transportadoraChegada, n.motoristaChegada, n.motoristaCpfChegada, n.placaChegada, n.conferenteChegada].join("|");
    const g = grupos.get(chave);
    if (g) { g.ids.push(n.id); g.numeros.push(n.numero); }
    else grupos.set(chave, { nota: n, ids: [n.id], numeros: [n.numero] });
  }
  const semDados = notas.filter((n) => !temChegada(n));

  // base: dados que abrem no formulario; ids: NFs que ja vem marcadas
  function abrir(base: NotaChegada | null, ids: string[]) {
    setDados(base ? {
      transportadoraChegada: base.transportadoraChegada || "",
      motoristaChegada: base.motoristaChegada || "",
      motoristaCpfChegada: base.motoristaCpfChegada || "",
      placaChegada: base.placaChegada || "",
      conferenteChegada: base.conferenteChegada || "",
    } : CHEGADA_VAZIA);
    setSelecionadas(ids);
    setAberto(true);
  }

  async function salvar() {
    if (selecionadas.length === 0) { toast.error("Marque ao menos uma NF"); return; }
    setSalvando(true);
    try {
      const res = await fetch("/api/notas/chegada", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notaIds: selecionadas, ...dados }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao salvar");
      toast.success(`Dados de chegada salvos em ${data.atualizadas} NF(s)`);
      setAberto(false);
      onSalvo();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSalvando(false);
    }
  }

  // Sem dados e sem permissao de editar: nada a mostrar
  if (grupos.size === 0 && readOnly) return null;

  return (
    <Card>
      <div className="flex items-center gap-2 font-head text-sm font-bold mb-3">
        <Truck size={15} style={{ color: "var(--accent)" }} /> Recebimento — quem deixou a carga
      </div>

      <div className="space-y-3">
        {/* Um bloco por caminhao, dizendo por extenso quais NFs ele trouxe */}
        {Array.from(grupos.values()).map(({ nota, ids, numeros }) => (
          <div key={ids.join(",")} className="rounded-lg p-3" style={{ border: "1px solid var(--border)" }}>
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="text-xs" style={{ color: "var(--text2)" }}>
                Trouxe {numeros.length > 1 ? "as NFs" : "a NF"} <b className="font-mono" style={{ color: "var(--text)" }}>{numeros.join(", ")}</b>
              </div>
              {!readOnly && (
                <Button variant="ghost" size="sm" onClick={() => abrir(nota, ids)}>
                  <Pencil size={13} /> Editar
                </Button>
              )}
            </div>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <Dado label="Transportadora" valor={nota.transportadoraChegada} />
              <Dado label="Motorista" valor={nota.motoristaChegada} />
              <Dado label="CPF" valor={nota.motoristaCpfChegada} mono />
              <Dado label="Placa(s)" valor={nota.placaChegada} mono />
              <Dado label="Conferente" valor={nota.conferenteChegada} />
            </div>
          </div>
        ))}

        {/* NFs que ninguem informou quem trouxe */}
        {semDados.length > 0 && (
          <div className="rounded-lg p-3 flex flex-wrap items-center justify-between gap-2" style={{ border: "1px dashed var(--border2, var(--border))" }}>
            <div className="text-xs" style={{ color: "var(--text2)" }}>
              Sem informação de quem trouxe: <b className="font-mono" style={{ color: "var(--text)" }}>NF {semDados.map((n) => n.numero).join(", ")}</b>
            </div>
            {!readOnly && (
              <Button variant="ghost" size="sm" onClick={() => abrir(null, semDados.map((n) => n.id))}>
                <Pencil size={13} /> Informar
              </Button>
            )}
          </div>
        )}
      </div>

      <Modal open={aberto} onClose={() => setAberto(false)} title="Quem deixou a carga" size="md">
        <div className="space-y-4">
          <CamposChegada value={dados} onChange={setDados} />

          {notas.length > 1 && (
            <div>
              <div className="text-[10px] font-bold uppercase" style={{ color: "var(--text3)" }}>NFs que vieram neste caminhão</div>
              <p className="text-xs mb-2" style={{ color: "var(--text3)" }}>
                Os dados acima são gravados só nas NFs marcadas. As desmarcadas ficam como estão.
              </p>
              <div className="flex flex-wrap gap-2">
                {notas.map((n) => {
                  const marcada = selecionadas.includes(n.id);
                  return (
                    <label key={n.id} className="flex items-center gap-1.5 text-xs font-mono px-2 py-1 rounded-lg cursor-pointer"
                      style={{ background: "var(--surface2)", border: `1px solid ${marcada ? "var(--accent)" : "var(--border)"}` }}>
                      <input type="checkbox" checked={marcada}
                        onChange={(e) => setSelecionadas((s) => e.target.checked ? [...s, n.id] : s.filter((x) => x !== n.id))} />
                      {n.numero}
                      <span className="font-sans" style={{ color: "var(--text3)" }}>
                        · {n.motoristaChegada || (temChegada(n) ? n.transportadoraChegada : "sem dados")}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setAberto(false)}>Cancelar</Button>
            <Button onClick={salvar} loading={salvando}>Salvar</Button>
          </div>
        </div>
      </Modal>
    </Card>
  );
}
