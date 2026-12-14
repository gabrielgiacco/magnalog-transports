"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { Upload, X, AlertTriangle, CheckCircle2, Copy } from "lucide-react";
import { Button, Input, Select } from "@/components/ui";
import { ModalLargo } from "@/components/ui/ModalLargo";
import { formatCurrency } from "@/lib/utils";
import { parseCTeXML } from "@/lib/cte-parser";
import { consolidarCtes, checklistCiot, textoParaCopiar, cteParaCiot, type CteCiot, type DadosContratacao } from "@/lib/ciot/operacao";

type Motorista = { id: string; nome: string; cpf: string | null; rntrc: string | null; tipo: string };
type Veiculo = { id: string; placa: string; rntrc: string | null; motoristaId: string | null; dono: { id: string; nome: string } | null };
type Lido = { arquivo: File; cte: CteCiot };

const VAZIO: DadosContratacao = {
  contratadoDoc: "", contratadoNome: "", rntrc: "", motoristaNome: "", motoristaCpf: "",
  placaTracao: "", placasReboque: [], valorFrete: 0, valorPedagio: 0, adiantamento: 0,
};
const kg = (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} kg`;

export function NovaOperacaoCiotModal({ open, onClose, onCriada }: { open: boolean; onClose: () => void; onCriada: () => void }) {
  const [lidos, setLidos] = useState<Lido[]>([]);
  const [errosXml, setErrosXml] = useState<string[]>([]);
  const [dados, setDados] = useState<DadosContratacao>(VAZIO);
  const [reboques, setReboques] = useState("");
  const [motoristaId, setMotoristaId] = useState("");
  const [veiculoId, setVeiculoId] = useState("");
  const [motoristas, setMotoristas] = useState<Motorista[]>([]);
  const [veiculos, setVeiculos] = useState<Veiculo[]>([]);
  const [salvando, setSalvando] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setLidos([]); setErrosXml([]); setDados(VAZIO); setReboques(""); setMotoristaId(""); setVeiculoId("");
    Promise.all([fetch("/api/motoristas?ativo=true").then((r) => r.json()), fetch("/api/veiculos").then((r) => r.json())])
      .then(([m, v]) => { setMotoristas(Array.isArray(m) ? m : []); setVeiculos(Array.isArray(v) ? v : []); })
      .catch(() => toast.error("Não carregou motoristas e veículos"));
  }, [open]);

  const dadosFinais = useMemo<DadosContratacao>(
    () => ({ ...dados, placasReboque: reboques.split(/[,;/\s]+/).filter(Boolean) }),
    [dados, reboques],
  );
  const consolidado = useMemo(() => consolidarCtes(lidos.map((l) => l.cte)), [lidos]);
  const { pendencias, avisos } = useMemo(() => checklistCiot(consolidado, dadosFinais), [consolidado, dadosFinais]);

  async function adicionarArquivos(files: FileList | null) {
    if (!files?.length) return;
    const novos: Lido[] = [];
    const erros: string[] = [];
    for (const f of Array.from(files)) {
      try {
        novos.push({ arquivo: f, cte: cteParaCiot(parseCTeXML(await f.text())) });
      } catch (e: any) {
        erros.push(`${f.name}: ${e?.message || "não é um CT-e"}`);
      }
    }
    setLidos((atual) => [...atual, ...novos.filter((n) => !atual.some((a) => a.cte.chave === n.cte.chave))]);
    setErrosXml(erros);
    if (inputRef.current) inputRef.current.value = "";
  }

  const set = (campo: keyof DadosContratacao, valor: string | number) => setDados((d) => ({ ...d, [campo]: valor }));

  function escolherMotorista(id: string) {
    setMotoristaId(id);
    const m = motoristas.find((x) => x.id === id);
    if (!m) return;
    setDados((d) => ({
      ...d,
      motoristaNome: m.nome,
      motoristaCpf: m.cpf || "",
      // Agregado autonomo costuma ser o proprio contratado; frota fica para preencher
      ...(m.tipo !== "FROTA" && !d.contratadoDoc ? { contratadoNome: m.nome, contratadoDoc: m.cpf || "", rntrc: m.rntrc || d.rntrc } : {}),
    }));
    const v = veiculos.find((x) => x.motoristaId === id);
    if (v && !veiculoId) escolherVeiculo(v.id);
  }

  function escolherVeiculo(id: string) {
    setVeiculoId(id);
    const v = veiculos.find((x) => x.id === id);
    if (!v) return;
    setDados((d) => ({ ...d, placaTracao: v.placa, rntrc: d.rntrc || v.rntrc || "" }));
    const dono = v.dono && motoristas.find((m) => m.id === v.dono!.id);
    if (dono) setDados((d) => ({ ...d, contratadoNome: dono.nome, contratadoDoc: dono.cpf || d.contratadoDoc, rntrc: dono.rntrc || v.rntrc || d.rntrc }));
  }

  async function copiar() {
    await navigator.clipboard.writeText(textoParaCopiar(consolidado, dadosFinais));
    toast.success("Dados copiados — cole na e-Frete");
  }

  async function salvar() {
    setSalvando(true);
    try {
      const fd = new FormData();
      lidos.forEach((l) => fd.append("files", l.arquivo));
      fd.append("dados", JSON.stringify(dadosFinais));
      if (motoristaId) fd.append("motoristaId", motoristaId);
      if (veiculoId) fd.append("veiculoId", veiculoId);
      const res = await fetch("/api/ciot", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error([data.error, ...(data.pendencias || []), ...(data.erros || [])].filter(Boolean).join(" · "));
      toast.success("Operação salva — agora gere o CIOT na e-Frete e cole o número");
      onCriada();
      onClose();
    } catch (e: any) {
      toast.error(e.message || "Erro ao salvar");
    } finally {
      setSalvando(false);
    }
  }

  const painel = (
    <div className="space-y-3 text-sm">
      <div className="grid grid-cols-2 gap-2">
        <Resumo rotulo="CT-es" valor={String(consolidado.ctes.length)} />
        <Resumo rotulo="Viagens" valor={String(consolidado.viagens.length)} />
        <Resumo rotulo="Peso" valor={kg(consolidado.pesoKg)} />
        <Resumo rotulo="Valor da carga" valor={formatCurrency(consolidado.valorCarga)} />
        <Resumo rotulo="Frete dos CT-es" valor={formatCurrency(consolidado.valorFreteCtes)} />
        <Resumo rotulo="Saldo ao contratado" valor={formatCurrency(dadosFinais.valorFrete - dadosFinais.adiantamento)} />
      </div>
      {consolidado.viagens.map((v, i) => (
        <div key={i} className="text-xs" style={{ color: "var(--text2)" }}>
          <b>{v.origem.nome}/{v.origem.uf}</b> → <b>{v.destino.nome}/{v.destino.uf}</b> · {v.chaves.length} CT-e · {kg(v.pesoKg)}
        </div>
      ))}
      {pendencias.length > 0 ? (
        <ul className="text-xs rounded-lg border px-3 py-2 space-y-1 text-amber-500 border-amber-500/30 bg-amber-500/10">
          {pendencias.map((p) => <li key={p} className="flex gap-1.5"><AlertTriangle size={13} className="shrink-0 mt-0.5" />{p}</li>)}
        </ul>
      ) : (
        <div className="text-xs rounded-lg border px-3 py-2 text-emerald-500 border-emerald-500/30 bg-emerald-500/10 flex gap-1.5">
          <CheckCircle2 size={13} className="shrink-0 mt-0.5" /> Tudo pronto para gerar o CIOT
        </div>
      )}
      {avisos.map((a) => <p key={a} className="text-xs" style={{ color: "var(--text3)" }}>⚠ {a}</p>)}
      <Button variant="ghost" size="sm" onClick={copiar} disabled={consolidado.ctes.length === 0}><Copy size={13} /> Copiar dados para a e-Frete</Button>
    </div>
  );

  return (
    <ModalLargo
      open={open}
      onClose={onClose}
      titulo="Nova operação de CIOT"
      subtitulo="Suba os CT-es da viagem, escolha motorista e veículo e informe o frete do contratado"
      painel={{ titulo: "Resumo", conteudo: painel }}
      rodape={<>
        <Button variant="ghost" onClick={onClose} disabled={salvando}>Cancelar</Button>
        <Button onClick={salvar} loading={salvando} disabled={pendencias.length > 0}>Salvar operação</Button>
      </>}
    >
      <div className="space-y-4">
        <div>
          <input ref={inputRef} type="file" accept=".xml" multiple className="hidden" onChange={(e) => adicionarArquivos(e.target.files)} />
          <Button variant="ghost" onClick={() => inputRef.current?.click()}><Upload size={14} /> Adicionar XMLs de CT-e</Button>
          {errosXml.map((e) => <p key={e} className="text-xs text-red-400 mt-1">{e}</p>)}
          {lidos.length > 0 && (
            <div className="mt-2 max-h-48 overflow-y-auto rounded-lg border" style={{ borderColor: "var(--border)" }}>
              {lidos.map((l) => (
                <div key={l.cte.chave} className="flex items-center gap-2 px-3 py-1.5 text-xs border-b last:border-b-0" style={{ borderColor: "var(--border)", color: "var(--text2)" }}>
                  <b className="font-mono">CT-e {l.cte.numero}</b>
                  <span className="truncate flex-1">{l.cte.destinatarioNome} · {l.cte.destino.nome}/{l.cte.destino.uf} · {kg(l.cte.pesoKg)}</span>
                  <button type="button" title="Tirar" onClick={() => setLidos((a) => a.filter((x) => x.cte.chave !== l.cte.chave))}><X size={13} /></button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Select label="Motorista" value={motoristaId} onChange={(e) => escolherMotorista(e.target.value)}>
            <option value="">—</option>
            {motoristas.map((m) => <option key={m.id} value={m.id}>{m.nome}{m.tipo === "FROTA" ? " (frota)" : ""}</option>)}
          </Select>
          <Select label="Veículo (cavalo/caminhão)" value={veiculoId} onChange={(e) => escolherVeiculo(e.target.value)}>
            <option value="">—</option>
            {veiculos.map((v) => <option key={v.id} value={v.id}>{v.placa}{v.dono ? ` · ${v.dono.nome}` : ""}</option>)}
          </Select>
          <Input label="Nome do motorista" value={dados.motoristaNome} onChange={(e) => set("motoristaNome", e.target.value)} />
          <Input label="CPF do motorista" value={dados.motoristaCpf} onChange={(e) => set("motoristaCpf", e.target.value)} />
          <Input label="Placa do cavalo/caminhão" value={dados.placaTracao} onChange={(e) => set("placaTracao", e.target.value.toUpperCase())} />
          <Input label="Placas das carretas (se houver)" placeholder="ABC1D23, XYZ9K87" value={reboques} onChange={(e) => setReboques(e.target.value.toUpperCase())} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input label="Contratado (quem recebe o frete)" value={dados.contratadoNome} onChange={(e) => set("contratadoNome", e.target.value)} />
          <Input label="CPF/CNPJ do contratado" value={dados.contratadoDoc} onChange={(e) => set("contratadoDoc", e.target.value)} />
          <Input label="RNTRC do contratado" value={dados.rntrc} onChange={(e) => set("rntrc", e.target.value)} />
          <Input label="Frete do contratado (R$)" type="number" step="0.01" min="0" value={dados.valorFrete || ""} onChange={(e) => set("valorFrete", Number(e.target.value))} />
          <Input label="Adiantamento (R$)" type="number" step="0.01" min="0" value={dados.adiantamento || ""} onChange={(e) => set("adiantamento", Number(e.target.value))} />
          <Input label="Pedágio (R$)" type="number" step="0.01" min="0" value={dados.valorPedagio || ""} onChange={(e) => set("valorPedagio", Number(e.target.value))} />
        </div>
      </div>
    </ModalLargo>
  );
}

function Resumo({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="rounded-lg border px-2.5 py-1.5" style={{ borderColor: "var(--border)", background: "var(--surface2)" }}>
      <div className="text-[10px] uppercase tracking-widest font-mono" style={{ color: "var(--text3)" }}>{rotulo}</div>
      <div className="font-bold" style={{ color: "var(--text)" }}>{valor}</div>
    </div>
  );
}
