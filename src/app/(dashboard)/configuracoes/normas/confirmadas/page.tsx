"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import { CheckCircle2, Pencil, X } from "lucide-react";
import { Topbar } from "@/components/layout/Topbar";
import { Button, Card, Empty, Loading } from "@/components/ui";
import { formatDate } from "@/lib/utils";

type Confirmada = {
  id: string; clienteCnpj: string; fornecedorCnpj: string; codigoProduto: string; descricao: string | null;
  lastro: number; altura: number; quantidadeCaixasPalete: number;
  confirmadaPor: string | null; confirmadaEm: string | null; alturaCaixaMedidaCm: number | null;
  revisadaPor: string | null; revisadaEm: string | null;
  fotoUrl: string | null; fornecedorNome: string | null;
  entrega: { id: string; codigo: string; razaoSocial: string; cidade: string } | null;
};

const formatCnpj = (v: string) => v.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
const entrada = "px-2 py-1.5 rounded-lg text-sm border";
const estilo = { background: "var(--surface2)", borderColor: "var(--border)", color: "var(--text)" };

function Linha({ n, podeRevisar, onMudou, onFoto }: { n: Confirmada; podeRevisar: boolean; onMudou: () => void; onFoto: (u: string) => void }) {
  const [editando, setEditando] = useState(false);
  const [lastro, setLastro] = useState(String(n.lastro));
  const [camadas, setCamadas] = useState(String(n.altura));
  const [salvando, setSalvando] = useState(false);

  const enviar = async (acao: "aprovar" | "corrigir") => {
    setSalvando(true);
    try {
      const r = await fetch("/api/normas-paletizacao/confirmadas", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: n.id, acao, lastro: Number(lastro), camadas: Number(camadas) }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      toast.success(acao === "aprovar" ? "Norma aprovada" : "Norma corrigida");
      setEditando(false);
      onMudou();
    } catch (e: any) {
      toast.error(e.message || "Erro ao salvar");
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Card className="p-3 flex flex-col sm:flex-row gap-4">
      {n.fotoUrl ? (
        <button className="shrink-0" onClick={() => onFoto(n.fotoUrl!)} title="Ver foto">
          <img src={n.fotoUrl} alt={`Palete ${n.codigoProduto}`} className="w-full sm:w-36 h-36 object-cover rounded-lg" />
        </button>
      ) : <div className="w-full sm:w-36 h-36 rounded-lg grid place-items-center text-xs" style={{ background: "var(--surface2)", color: "var(--text3)" }}>sem foto</div>}

      <div className="flex-1 min-w-0 space-y-1 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs text-orange-400">{n.codigoProduto}</span>
          {n.revisadaEm
            ? <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300">aprovada por {n.revisadaPor}</span>
            : <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300">aguardando revisão</span>}
        </div>
        <div className="font-semibold truncate">{n.descricao || "—"}</div>
        <div className="text-xs" style={{ color: "var(--text3)" }}>
          Cliente: {n.entrega?.razaoSocial || formatCnpj(n.clienteCnpj)}{n.entrega?.cidade ? ` · ${n.entrega.cidade}` : ""} · {formatCnpj(n.clienteCnpj)}
        </div>
        <div className="text-xs" style={{ color: "var(--text3)" }}>Fornecedor: {n.fornecedorNome || formatCnpj(n.fornecedorCnpj)}</div>
        <div className="text-xs" style={{ color: "var(--text3)" }}>
          Conferido por <b>{n.confirmadaPor || "?"}</b>{n.confirmadaEm ? ` em ${formatDate(n.confirmadaEm)}` : ""}
          {n.entrega && <> · carga <Link className="text-sky-400 hover:underline" href={`/entregas/${n.entrega.id}`}>{n.entrega.codigo}</Link></>}
          {n.alturaCaixaMedidaCm ? ` · caixa medida: ${n.alturaCaixaMedidaCm} cm` : ""}
        </div>
      </div>

      <div className="flex flex-col items-start sm:items-end gap-2 shrink-0">
        {editando ? (
          <div className="flex items-center gap-1">
            <input className={`${entrada} w-16 text-center`} style={estilo} value={lastro} onChange={(e) => setLastro(e.target.value.replace(/\D/g, ""))} />
            <span>×</span>
            <input className={`${entrada} w-16 text-center`} style={estilo} value={camadas} onChange={(e) => setCamadas(e.target.value.replace(/\D/g, ""))} />
            <span className="text-sm font-bold">= {Number(lastro) * Number(camadas) || "—"}</span>
          </div>
        ) : (
          <div className="text-lg font-bold text-emerald-400">{n.lastro} × {n.altura} = {n.quantidadeCaixasPalete}</div>
        )}
        {podeRevisar && (
          <div className="flex gap-2">
            {editando ? (
              <>
                <Button size="sm" variant="ghost" onClick={() => setEditando(false)}><X size={14} /> Cancelar</Button>
                <Button size="sm" loading={salvando} onClick={() => enviar("corrigir")}>Salvar correção</Button>
              </>
            ) : (
              <>
                <Button size="sm" variant="ghost" onClick={() => setEditando(true)}><Pencil size={14} /> Corrigir</Button>
                {!n.revisadaEm && <Button size="sm" variant="success" loading={salvando} onClick={() => enviar("aprovar")}><CheckCircle2 size={14} /> Aprovar</Button>}
              </>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}

export default function NormasConfirmadasPage() {
  const { data: session } = useSession();
  const podeRevisar = (session?.user as any)?.role === "ADMIN";
  const [status, setStatus] = useState("AGUARDANDO");
  const [busca, setBusca] = useState("");
  const [normas, setNormas] = useState<Confirmada[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [foto, setFoto] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const r = await fetch(`/api/normas-paletizacao/confirmadas?status=${status}`);
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setNormas(d.normas || []);
    } catch (e: any) {
      toast.error(e.message || "Erro ao carregar");
    } finally {
      setCarregando(false);
    }
  }, [status]);

  useEffect(() => { carregar(); }, [carregar]);

  const termo = busca.trim().toUpperCase();
  const visiveis = normas.filter((n) => !termo || [n.codigoProduto, n.descricao, n.entrega?.razaoSocial, n.fornecedorNome, n.clienteCnpj, n.fornecedorCnpj]
    .some((v) => String(v || "").toUpperCase().includes(termo)));

  return (
    <>
      <Topbar title="Normas confirmadas" subtitle="Paletes montados pelo conferente até o limite de altura do cliente" />
      <div className="flex-1 overflow-y-auto p-3 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Cliente, fornecedor, código ou produto..."
            className={`${entrada} w-72`} style={estilo} />
          {[["AGUARDANDO", "Aguardando revisão"], ["APROVADA", "Aprovadas"], ["", "Todas"]].map(([v, rotulo]) => (
            <button key={v} onClick={() => setStatus(v)}
              className={`px-3 py-1.5 rounded-full text-xs border ${status === v ? "border-orange-400 text-orange-300" : ""}`}
              style={status === v ? undefined : { borderColor: "var(--border)", color: "var(--text3)" }}>{rotulo}</button>
          ))}
          <Link href="/configuracoes/normas" className="ml-auto text-xs text-sky-400 hover:underline">Voltar às normas</Link>
        </div>

        {carregando ? <Loading /> : visiveis.length === 0
          ? <Empty icon="📦" text={status === "AGUARDANDO" ? "Nenhuma norma aguardando revisão." : "Nenhuma norma confirmada com esses filtros."} />
          : visiveis.map((n) => <Linha key={n.id} n={n} podeRevisar={podeRevisar} onMudou={carregar} onFoto={setFoto} />)}
      </div>

      {foto && (
        <div className="fixed inset-0 z-50 bg-black/80 grid place-items-center p-4" onClick={() => setFoto(null)}>
          <img src={foto} alt="Foto do palete" className="max-h-full max-w-full rounded-lg" />
        </div>
      )}
    </>
  );
}
