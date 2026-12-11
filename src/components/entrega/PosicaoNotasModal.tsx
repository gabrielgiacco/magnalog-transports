"use client";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { AlertTriangle, Copy, Search, X } from "lucide-react";
import { Button, Input, Textarea } from "@/components/ui";
import { ModalLargo, SecaoModal } from "@/components/ui/ModalLargo";
import { extrairNumeros, fornecedoresDaLista, situacao, textoPosicao, type LinhaPosicao } from "@/lib/posicao-notas";
import { formatDate } from "@/lib/utils";

// Só a lista e o que foi escrito: os dados da entrega são buscados de novo ao
// abrir, para nunca mandar ao cliente um status velho.
const RASCUNHO_KEY = "posicao_notas";
type Rascunho = { ids: string[]; posicoes: Record<string, string> };

function lerRascunho(): Rascunho {
  try {
    const r = JSON.parse(sessionStorage.getItem(RASCUNHO_KEY) || "null");
    if (r && Array.isArray(r.ids)) return { ids: r.ids, posicoes: r.posicoes || {} };
  } catch {}
  return { ids: [], posicoes: {} };
}

/** Montar só quando aberto: é a montagem que lê o rascunho. */
export function PosicaoNotasModal({ onClose }: { onClose: () => void }) {
  const [rascunho] = useState(lerRascunho);
  const [busca, setBusca] = useState("");
  const [buscando, setBuscando] = useState(false);
  const [linhas, setLinhas] = useState<LinhaPosicao[]>([]);
  const [naoEncontradas, setNaoEncontradas] = useState<string[]>([]);
  const [posicoes, setPosicoes] = useState<Record<string, string>>(rascunho.posicoes);
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const [textoLote, setTextoLote] = useState("");
  // Só grava o rascunho depois de recarregar o anterior, para não apagá-lo.
  const [pronto, setPronto] = useState(rascunho.ids.length === 0);

  async function buscar(campo: "nf" | "id", valores: string[]) {
    setBuscando(true);
    try {
      const params = new URLSearchParams(valores.map((v) => [campo, v]));
      const res = await fetch(`/api/entregas/posicao?${params}`, { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Erro ao buscar as notas");
      const novas: LinhaPosicao[] = data.linhas;
      setLinhas((atuais) => {
        const porId = new Map(novas.map((l) => [l.id, l]));
        const jaTem = new Set(atuais.map((l) => l.id));
        return atuais.map((l) => porId.get(l.id) ?? l).concat(novas.filter((l) => !jaTem.has(l.id)));
      });
      setNaoEncontradas(data.naoEncontradas);
      setPronto(true);
      return true;
    } catch (e: any) {
      toast.error(e.message || "Erro ao buscar as notas");
      return false;
    } finally {
      setBuscando(false);
    }
  }

  useEffect(() => {
    if (rascunho.ids.length) buscar("id", rascunho.ids);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!pronto) return;
    try {
      sessionStorage.setItem(RASCUNHO_KEY, JSON.stringify({ ids: linhas.map((l) => l.id), posicoes }));
    } catch {}
  }, [pronto, linhas, posicoes]);

  async function pesquisar() {
    const numeros = extrairNumeros(busca);
    if (!numeros.length) { toast.error("Digite ou cole ao menos um número de NF"); return; }
    if (await buscar("nf", numeros)) setBusca("");
  }

  function remover(id: string) {
    setLinhas((ls) => ls.filter((l) => l.id !== id));
    setMarcadas((m) => m.filter((x) => x !== id));
    setPosicoes(({ [id]: _, ...resto }) => resto);
  }

  function limpar() {
    setLinhas([]); setPosicoes({}); setMarcadas([]); setNaoEncontradas([]); setBusca(""); setTextoLote("");
  }

  function aplicarLote() {
    setPosicoes((p) => marcadas.reduce((novo, id) => ({ ...novo, [id]: textoLote }), p));
    setMarcadas([]); setTextoLote("");
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      toast.success("Copiado! É só colar no WhatsApp");
    } catch {
      toast.error("Não deu para copiar. Selecione o texto ao lado e use Ctrl+C");
    }
  }

  const texto = textoPosicao(linhas, posicoes);
  const fornecedores = fornecedoresDaLista(linhas);
  const todasMarcadas = linhas.length > 0 && marcadas.length === linhas.length;

  return (
    <ModalLargo
      open
      onClose={onClose}
      titulo="Posição de Notas"
      subtitulo="Pesquise as notas, escreva a posição de cada uma e copie a mensagem para o cliente"
      painel={{
        titulo: "Mensagem para o WhatsApp",
        conteudo: texto ? (
          <pre className="text-xs whitespace-pre-wrap break-words select-text" style={{ color: "var(--text)", fontFamily: "'Inter', sans-serif" }}>{texto}</pre>
        ) : (
          <p className="text-xs" style={{ color: "var(--text3)" }}>O texto aparece aqui conforme você adiciona as notas.</p>
        ),
      }}
      rodape={
        <>
          <Button variant="ghost" onClick={limpar} disabled={!linhas.length && !naoEncontradas.length}>Limpar</Button>
          <Button onClick={copiar} disabled={!texto}><Copy size={14} /> Copiar</Button>
        </>
      }
    >
      <SecaoModal titulo="Notas fiscais">
        <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
          <Textarea
            autoFocus
            rows={2}
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); if (!buscando) pesquisar(); } }}
            placeholder="Digite ou cole as notas. Ex: 1674301, 84529, 84610"
            aria-label="Números das notas fiscais"
          />
          <Button onClick={pesquisar} loading={buscando} className="flex-shrink-0">{!buscando && <Search size={14} />} Buscar</Button>
        </div>
        {naoEncontradas.length > 0 && <Aviso texto={`Não encontrei no sistema: ${naoEncontradas.join(", ")}`} />}
        {fornecedores.length > 1 && (
          <Aviso texto={`A lista tem notas de ${fornecedores.length} fornecedores: ${fornecedores.join(", ")}. Confira antes de mandar.`} />
        )}
      </SecaoModal>

      {linhas.length > 0 && (
        <SecaoModal titulo={`Entregas (${linhas.length})`}>
          <div className="flex flex-col sm:flex-row gap-3 sm:items-center mb-3">
            <label className="flex items-center gap-2 text-xs flex-shrink-0 cursor-pointer" style={{ color: "var(--text2)" }}>
              <input type="checkbox" checked={todasMarcadas} onChange={() => setMarcadas(todasMarcadas ? [] : linhas.map((l) => l.id))} />
              Marcar todas
            </label>
            <Input value={textoLote} onChange={(e) => setTextoLote(e.target.value)} disabled={!marcadas.length}
              placeholder={marcadas.length ? "Mesma posição para as marcadas" : "Marque as notas para escrever em várias de uma vez"} />
            <Button variant="ghost" size="sm" className="flex-shrink-0" onClick={aplicarLote} disabled={!marcadas.length || !textoLote.trim()}>
              Aplicar{marcadas.length ? ` em ${marcadas.length}` : ""}
            </Button>
          </div>

          <div className="space-y-2">
            {linhas.map((l) => (
              <div key={l.id} className="flex items-start gap-3 rounded-lg p-3" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
                <input type="checkbox" className="mt-1" aria-label={`Marcar NF ${l.nfs.join(", ")}`} checked={marcadas.includes(l.id)}
                  onChange={() => setMarcadas((m) => (m.includes(l.id) ? m.filter((x) => x !== l.id) : m.concat(l.id)))} />
                <div className="flex-1 min-w-0 grid grid-cols-1 lg:grid-cols-2 gap-x-4 gap-y-2">
                  <div className="min-w-0">
                    <div className="text-xs font-mono font-bold" style={{ color: "var(--accent)" }}>NF {l.nfs.join(", ")}</div>
                    <div className="text-xs font-semibold truncate" title={l.cliente}>{l.cliente}</div>
                    <div className="text-[11px] truncate" title={l.fornecedores.join(", ")} style={{ color: "var(--text3)" }}>{l.fornecedores.join(", ") || "—"}</div>
                    <div className="text-[11px] mt-1" style={{ color: "var(--text2)" }}>
                      {situacao(l)}{l.dataAgendada ? ` · Agendado ${formatDate(l.dataAgendada)}` : ""}
                    </div>
                  </div>
                  <Input value={posicoes[l.id] || ""} onChange={(e) => setPosicoes((p) => ({ ...p, [l.id]: e.target.value }))}
                    placeholder="Posição (ex: aguardando agenda)" aria-label={`Posição da NF ${l.nfs.join(", ")}`} />
                </div>
                <button type="button" onClick={() => remover(l.id)} aria-label={`Tirar NF ${l.nfs.join(", ")} da lista`} className="p-1 rounded hover:opacity-70" style={{ color: "var(--text3)" }}>
                  <X size={14} />
                </button>
              </div>
            ))}
          </div>
        </SecaoModal>
      )}
    </ModalLargo>
  );
}

function Aviso({ texto }: { texto: string }) {
  return (
    <div className="flex items-start gap-2 mt-3 px-3 py-2 rounded-lg text-xs" style={{ background: "rgba(245,158,11,.12)", border: "1px solid rgba(245,158,11,.3)", color: "#d97706" }}>
      <AlertTriangle size={14} className="flex-shrink-0 mt-px" /> <span>{texto}</span>
    </div>
  );
}
