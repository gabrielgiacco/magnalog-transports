"use client";
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Plus, Search, Copy, CheckCircle2, XCircle, Flag } from "lucide-react";
import { Button, Card, Empty, Loading } from "@/components/ui";
import { formatCurrency, formatDate } from "@/lib/utils";
import { NovaOperacaoCiotModal } from "@/components/ciot/NovaOperacaoCiotModal";
import { textoParaCopiar, type Consolidado, type CteCiot, type ViagemCiot } from "@/lib/ciot/operacao";

type Status = "RASCUNHO" | "EMITIDO" | "ENCERRADO" | "CANCELADO";
interface Operacao {
  id: string;
  status: Status;
  numeroCiot: string | null;
  motoristaNome: string;
  motoristaCpf: string;
  placaTracao: string;
  placasReboque: string[];
  contratadoNome: string;
  contratadoDoc: string;
  rntrc: string;
  valorFrete: number;
  valorPedagio: number;
  adiantamento: number;
  pesoKg: number;
  valorCarga: number;
  viagens: ViagemCiot[];
  createdAt: string;
  ctes: { numero: string; chaveCte: string; destinoNome: string }[];
}

const STATUS: Record<Status, { rotulo: string; cor: string }> = {
  RASCUNHO: { rotulo: "Aguardando CIOT", cor: "text-amber-500 border-amber-500/30 bg-amber-500/10" },
  EMITIDO: { rotulo: "CIOT emitido", cor: "text-emerald-500 border-emerald-500/30 bg-emerald-500/10" },
  ENCERRADO: { rotulo: "Encerrado", cor: "text-sky-500 border-sky-500/30 bg-sky-500/10" },
  CANCELADO: { rotulo: "Cancelado", cor: "text-red-400 border-red-400/30 bg-red-400/10" },
};

function textoDaOperacao(op: Operacao): string {
  const consolidado: Consolidado = {
    ctes: op.ctes.map((c) => ({ chave: c.chaveCte, numero: c.numero }) as CteCiot),
    viagens: op.viagens || [],
    pesoKg: op.pesoKg,
    valorCarga: op.valorCarga,
    valorFreteCtes: 0,
    emitentes: [],
    duplicadas: [],
  };
  return textoParaCopiar(consolidado, { ...op, placasReboque: op.placasReboque || [] });
}

export function CiotTab() {
  const [lista, setLista] = useState<Operacao[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [q, setQ] = useState("");
  const [novo, setNovo] = useState(false);
  const [numeros, setNumeros] = useState<Record<string, string>>({});

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const res = await fetch(`/api/ciot${q ? `?q=${encodeURIComponent(q)}` : ""}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setLista(data.operacoes || []);
    } catch (e: any) {
      toast.error(e.message || "Erro ao carregar");
    } finally {
      setCarregando(false);
    }
  }, [q]);

  useEffect(() => { carregar(); }, [carregar]);

  async function alterar(op: Operacao, body: object, ok: string) {
    const res = await fetch(`/api/ciot/${op.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return toast.error(data.error || "Erro");
    toast.success(ok);
    carregar();
  }

  async function copiar(op: Operacao) {
    await navigator.clipboard.writeText(textoDaOperacao(op));
    toast.success("Dados copiados");
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "var(--text3)" }} />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por nº do CIOT, CT-e, motorista ou placa"
            className="w-full pl-9 pr-3 py-2 rounded-lg text-sm outline-none"
            style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }}
          />
        </div>
        <Button onClick={() => setNovo(true)}><Plus size={14} /> Nova operação</Button>
      </div>

      <p className="text-xs" style={{ color: "var(--text3)" }}>
        Suba os CT-es da viagem, copie os dados e gere o CIOT na e-Frete; depois cole o número aqui para ele ficar
        ligado aos CT-es. Quando a integração com a e-Frete estiver pronta, o botão gera o CIOT direto.
      </p>

      {carregando ? <Loading /> : lista.length === 0 ? (
        <Empty text="Nenhuma operação de CIOT ainda" />
      ) : (
        <div className="space-y-2">
          {lista.map((op) => (
            <Card key={op.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${STATUS[op.status].cor}`}>{STATUS[op.status].rotulo}</span>
                    {op.numeroCiot && <b className="font-mono text-sm" style={{ color: "var(--text)" }}>CIOT {op.numeroCiot}</b>}
                    <span className="text-xs" style={{ color: "var(--text3)" }}>{formatDate(op.createdAt)}</span>
                  </div>
                  <div className="text-sm mt-1" style={{ color: "var(--text)" }}>
                    {op.motoristaNome} · {[op.placaTracao, ...(op.placasReboque || [])].join(" / ")}
                    {op.contratadoNome !== op.motoristaNome && <span style={{ color: "var(--text2)" }}> · contratado {op.contratadoNome}</span>}
                  </div>
                  <div className="text-xs mt-0.5" style={{ color: "var(--text2)" }}>
                    {op.ctes.length} CT-e ({op.ctes.map((c) => c.numero).join(", ")}) · {op.pesoKg.toLocaleString("pt-BR")} kg · frete {formatCurrency(op.valorFrete)}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="ghost" size="sm" onClick={() => copiar(op)}><Copy size={13} /> Copiar dados</Button>
                  {op.status === "RASCUNHO" && (
                    <>
                      <input
                        value={numeros[op.id] || ""}
                        onChange={(e) => setNumeros((n) => ({ ...n, [op.id]: e.target.value }))}
                        placeholder="Nº do CIOT"
                        className="w-40 px-2 py-1.5 rounded-lg text-sm font-mono outline-none"
                        style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }}
                      />
                      <Button size="sm" onClick={() => alterar(op, { numeroCiot: numeros[op.id] || "" }, "CIOT vinculado")}>
                        <CheckCircle2 size={13} /> Salvar nº
                      </Button>
                    </>
                  )}
                  {op.status === "EMITIDO" && (
                    <Button variant="ghost" size="sm" onClick={() => alterar(op, { acao: "encerrar" }, "Operação encerrada")}><Flag size={13} /> Encerrar</Button>
                  )}
                  {(op.status === "RASCUNHO" || op.status === "EMITIDO") && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => confirm("Cancelar esta operação? Os CT-es ficam livres para outro CIOT.") && alterar(op, { acao: "cancelar" }, "Operação cancelada")}
                    >
                      <XCircle size={13} /> Cancelar
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <NovaOperacaoCiotModal open={novo} onClose={() => setNovo(false)} onCriada={carregar} />
    </div>
  );
}
