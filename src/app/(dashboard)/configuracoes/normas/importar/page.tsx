"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { ArrowLeft, ArrowRight, Save } from "lucide-react";
import { Topbar } from "@/components/layout/Topbar";
import { Button, Card, Loading } from "@/components/ui";
import { ComboboxPesquisa, ComboboxOption } from "@/components/ui/ComboboxPesquisa";
import { avaliarLinha } from "@/lib/paletizacao/revisao";
import { Aba, linhasDasAbas, MapeamentoSalvo, PassoPlanilhas } from "./PassoPlanilhas";
import { LinhaTela, TabelaRevisao } from "./TabelaRevisao";

type Filial = { cnpj: string; razaoSocial: string; cidade: string | null };
type Resultado = { normasGravadas: number; porCodigo: number; porDescricao: number; manuais: number; calculadas: number; confirmadasMantidas: number; pendentes: number; alvos: string[] };

const formatCnpj = (v: string) => v.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
const PASSOS = ["Fornecedor e cliente", "Planilhas", "Revisão", "Resumo"];

function opcoesUnicas(lista: { cnpj: string | null; razaoSocial: string | null }[]): ComboboxOption[] {
  const vistos = new Set<string>();
  const out: ComboboxOption[] = [];
  for (const i of lista) {
    const cnpj = (i.cnpj || "").replace(/\D/g, "");
    if (cnpj.length !== 14 || vistos.has(cnpj)) continue;
    vistos.add(cnpj);
    out.push({ value: cnpj, label: i.razaoSocial || cnpj, sublabel: formatCnpj(cnpj) });
  }
  return out;
}

function Assistente() {
  const router = useRouter();
  const params = useSearchParams();
  const entregaId = params.get("entrega");
  const cargaNome = params.get("carga");

  const [passo, setPasso] = useState(0);
  const [fornecedores, setFornecedores] = useState<ComboboxOption[]>([]);
  const [clientes, setClientes] = useState<ComboboxOption[]>([]);
  const [fornecedor, setFornecedor] = useState(params.get("fornecedor")?.replace(/\D/g, "") || "");
  const [cliente, setCliente] = useState(params.get("cliente")?.replace(/\D/g, "") || "");
  const [filiais, setFiliais] = useState<Filial[]>([]);
  const [alvos, setAlvos] = useState<string[]>([]);
  const [salvos, setSalvos] = useState<MapeamentoSalvo[]>([]);
  const [abas, setAbas] = useState<Aba[]>([]);
  const [linhas, setLinhas] = useState<LinhaTela[]>([]);
  const [alturaPalete, setAlturaPalete] = useState(15);
  const [ocupado, setOcupado] = useState(false);
  const [resultado, setResultado] = useState<Resultado | null>(null);

  useEffect(() => {
    fetch("/api/normas-paletizacao/options").then((r) => r.json()).then((d) => {
      setFornecedores(opcoesUnicas(d.fornecedores || []));
      setClientes(opcoesUnicas(d.clientes || []));
    }).catch(() => toast.error("Erro ao carregar fornecedores e clientes"));
  }, []);

  useEffect(() => {
    setFiliais([]);
    setAlvos([]);
    if (cliente.length !== 14) return;
    fetch(`/api/normas-paletizacao/filiais?cnpj=${cliente}`).then((r) => r.json()).then((d) => setFiliais(d.filiais || [])).catch(() => {});
  }, [cliente]);

  useEffect(() => {
    setSalvos([]);
    if (!fornecedor) return;
    fetch(`/api/normas-paletizacao/mapeamentos?fornecedor=${fornecedor}`).then((r) => r.json()).then((d) => setSalvos(d.mapeamentos || [])).catch(() => {});
  }, [fornecedor]);

  // Cliente vindo da carga pode nao estar no cadastro de clientes.
  const opcoesCliente = useMemo(() => {
    if (!cliente || clientes.some((c) => c.value === cliente)) return clientes;
    const f = filiais.find((x) => x.cnpj === cliente);
    return [{ value: cliente, label: f?.razaoSocial || cliente, sublabel: formatCnpj(cliente) }, ...clientes];
  }, [clientes, cliente, filiais]);

  const casar = async () => {
    const linhasPlanilha = linhasDasAbas(abas);
    if (linhasPlanilha.length === 0) return toast.error("Nenhuma linha lida. Confira o mapeamento das colunas");
    setOcupado(true);
    try {
      const r = await fetch("/api/normas-paletizacao/importacao/previa", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fornecedorCnpj: fornecedor, clienteCnpj: cliente, entregaId, linhas: linhasPlanilha }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setLinhas(d.linhas);
      setAlturaPalete(d.alturaPaleteVazioCm);
      setPasso(2);
    } catch (e: any) {
      toast.error(e.message || "Erro ao casar a planilha");
    } finally {
      setOcupado(false);
    }
  };

  const gravar = async () => {
    const marcadas = linhas.filter((l) => l.marcada && l.lastro && l.camadas);
    if (marcadas.length === 0) return toast.error("Marque ao menos um item com lastro e camadas");
    setOcupado(true);
    try {
      const usadas = abas.filter((a) => a.usar);
      const r = await fetch("/api/normas-paletizacao/importacao/confirmar", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fornecedorCnpj: fornecedor, clienteCnpj: cliente, cnpjsAlvo: alvos, entregaId,
          planilhas: usadas.map((a) => `${a.arquivo} · ${a.aba}`),
          mapeamentos: usadas.map((a) => ({ assinatura: a.assinatura, nome: `${a.arquivo} · ${a.aba}`, linhaCabecalho: a.linhaCabecalho, colunas: a.mapa })),
          itens: marcadas.map((l) => ({
            codigo: l.codigo, descricao: l.descricao, lastro: l.lastro, camadas: l.camadas, fonte: l.editada ? null : l.fonte,
            descricaoPlanilha: l.descricaoPlanilha, caixa: l.caixa, revisada: !!l.editada || avaliarLinha(l, alturaPalete).revisar,
          })),
        }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setResultado(d);
      setPasso(3);
      toast.success(`${d.normasGravadas} normas gravadas`);
    } catch (e: any) {
      toast.error(e.message || "Erro ao gravar");
    } finally {
      setOcupado(false);
    }
  };

  // Resumo: o que ficou sem norma ou pendente para o cliente escolhido.
  const pendencias = useMemo(() => linhas
    .filter((l) => !entregaId || l.naCarga)
    .map((l) => ({ l, a: avaliarLinha(l, alturaPalete) }))
    .filter(({ l, a }) => !a.mantida && (a.final.status !== "OK" || !l.marcada)), [linhas, alturaPalete, entregaId]);

  const substituicoes = useMemo(() => linhas.filter((l) => l.marcada && avaliarLinha(l, alturaPalete).muda).length, [linhas, alturaPalete]);
  const nomeFornecedor = fornecedores.find((f) => f.value === fornecedor)?.label || fornecedor;

  return (
    <>
      <Topbar title="Importar normas de paletização" subtitle="Planilha do fornecedor → norma de cada produto, já com a regra do cliente" />
      <div className="flex-1 overflow-y-auto p-3 sm:p-6 space-y-5">
        <div className="flex flex-wrap gap-2 text-xs">
          {PASSOS.map((p, i) => (
            <span key={p} className={`px-3 py-1 rounded-full border ${i === passo ? "border-orange-400 text-orange-300" : i < passo ? "border-emerald-600 text-emerald-400" : ""}`}
              style={i > passo ? { borderColor: "var(--border)", color: "var(--text3)" } : undefined}>{i + 1}. {p}</span>
          ))}
        </div>

        {passo === 0 && (
          <Card className="p-5 space-y-4">
            <div className="grid md:grid-cols-2 gap-4">
              <ComboboxPesquisa label="Fornecedor (emitente)" options={fornecedores} value={fornecedor} onChange={setFornecedor} searchPlaceholder="Nome ou CNPJ..." />
              <ComboboxPesquisa label="Cliente (destinatário)" options={opcoesCliente} value={cliente} onChange={setCliente} searchPlaceholder="Nome ou CNPJ..." />
            </div>
            {filiais.filter((f) => f.cnpj !== cliente).length > 0 && (
              <div className="rounded-lg border p-3 space-y-2" style={{ borderColor: "var(--border)" }}>
                <div className="text-xs font-semibold">Mandar a norma também para outros CNPJs desta empresa?</div>
                {filiais.filter((f) => f.cnpj !== cliente).map((f) => (
                  <label key={f.cnpj} className="flex items-center gap-2 text-xs cursor-pointer">
                    <input type="checkbox" checked={alvos.includes(f.cnpj)}
                      onChange={(e) => setAlvos(e.target.checked ? [...alvos, f.cnpj] : alvos.filter((c) => c !== f.cnpj))} />
                    <span className="font-mono">{formatCnpj(f.cnpj)}</span> {f.razaoSocial}{f.cidade ? ` · ${f.cidade}` : ""}
                  </label>
                ))}
                <div className="text-[11px]" style={{ color: "var(--text3)" }}>Desmarcado, a norma vai só para o CNPJ escolhido. Dá para copiar depois na página de normas.</div>
              </div>
            )}
            {entregaId && (
              <div className="text-xs text-orange-300">Carga {cargaNome || ""}: a revisão abre mostrando só os itens dela, mas a planilha é casada com todos os produtos do fornecedor.</div>
            )}
            <div className="flex justify-end">
              <Button disabled={fornecedor.length !== 14 || cliente.length !== 14} onClick={() => setPasso(1)}>Próximo <ArrowRight size={15} /></Button>
            </div>
          </Card>
        )}

        {passo === 1 && (
          <Card className="p-5 space-y-4">
            <div className="text-xs" style={{ color: "var(--text3)" }}>Fornecedor: <b>{nomeFornecedor}</b></div>
            <PassoPlanilhas abas={abas} setAbas={setAbas} salvos={salvos} />
            <div className="flex justify-between">
              <Button variant="ghost" onClick={() => setPasso(0)}><ArrowLeft size={15} /> Voltar</Button>
              <Button loading={ocupado} disabled={!abas.some((a) => a.usar)} onClick={casar}>Casar com os produtos <ArrowRight size={15} /></Button>
            </div>
          </Card>
        )}

        {passo === 2 && (
          <Card className="p-5 space-y-4">
            <TabelaRevisao linhas={linhas} setLinhas={setLinhas} alturaPaleteVazioCm={alturaPalete} temCarga={!!entregaId} />
            <div className="flex justify-between">
              <Button variant="ghost" onClick={() => setPasso(1)}><ArrowLeft size={15} /> Voltar às planilhas</Button>
              <Button variant="success" loading={ocupado} onClick={gravar}>
                <Save size={15} /> Gravar {linhas.filter((l) => l.marcada).length} itens{alvos.length ? ` em ${alvos.length + 1} CNPJs` : ""}
                {substituicoes > 0 && ` (${substituicoes} substituem a norma atual)`}
              </Button>
            </div>
          </Card>
        )}

        {passo === 3 && resultado && (
          <Card className="p-5 space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-center">
              {[
                ["Normas gravadas", resultado.normasGravadas],
                ["Casados por código", resultado.porCodigo],
                ["Casados por descrição", resultado.porDescricao],
                ["Calculados pela altura", resultado.calculadas],
                ["Editados à mão", resultado.manuais],
                ["Confirmadas mantidas", resultado.confirmadasMantidas],
                ["Pendentes do conferente", resultado.pendentes],
                ["CNPJs", resultado.alvos.length],
              ].map(([rotulo, valor]) => (
                <div key={rotulo as string} className="rounded-lg border p-3" style={{ borderColor: "var(--border)" }}>
                  <div className="text-2xl font-bold">{valor}</div>
                  <div className="text-[11px]" style={{ color: "var(--text3)" }}>{rotulo}</div>
                </div>
              ))}
            </div>
            <div>
              <div className="text-sm font-semibold mb-2">
                {pendencias.length === 0 ? "Nenhum item ficou sem norma." : `${pendencias.length} itens ficaram sem norma ou pendentes${entregaId ? " nesta carga" : ""}:`}
              </div>
              <ul className="text-xs space-y-1 max-h-80 overflow-y-auto">
                {pendencias.map(({ l, a }) => (
                  <li key={l.codigo}>
                    <span className="font-mono">{l.codigo}</span> · {l.descricao} —{" "}
                    <span className={a.final.status === "PENDENTE_CONFIRMACAO" ? "text-amber-400" : "text-red-400"}>
                      {a.final.status === "PENDENTE_CONFIRMACAO" ? "Pendente de confirmação do conferente"
                        : a.final.status === "SEM_NORMA" ? "Sem norma" : "Não gravado (ficou desmarcado)"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-wrap gap-2 justify-end">
              {entregaId && <Button variant="ghost" onClick={() => router.push(`/entregas/${entregaId}`)}>Voltar para a carga</Button>}
              <Button onClick={() => router.push("/configuracoes/normas")}>Ir para as normas</Button>
            </div>
          </Card>
        )}
      </div>
    </>
  );
}

export default function ImportarNormasPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Assistente />
    </Suspense>
  );
}
