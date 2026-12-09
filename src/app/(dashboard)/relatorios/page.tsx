"use client";
import { useEffect, useState, useCallback } from "react";
import { Topbar } from "@/components/layout/Topbar";
import { Card, Loading, Button, Modal } from "@/components/ui";
import toast from "react-hot-toast";
import { formatCurrency, formatWeight, formatDate } from "@/lib/utils";
import { escapeHtml } from "@/lib/escape-html";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  LineChart, Line, CartesianGrid, Legend, PieChart, Pie, Cell,
} from "recharts";
import { TrendingUp, Package, DollarSign, Weight, Users, Download, ChevronRight, X, Truck, MapPin, Warehouse, Printer, RefreshCw } from "lucide-react";

const MESES = ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];
const STATUS_COLORS: Record<string,string> = {
  PROGRAMADO:"#f59e0b",EM_SEPARACAO:"#3b82f6",CARREGADO:"#8b5cf6",
  EM_ROTA:"#6366f1",ENTREGUE:"#10b981",FINALIZADO:"#64748b",OCORRENCIA:"#ef4444",
};
const STATUS_LABELS: Record<string,string> = {
  PROGRAMADO:"Programado",EM_SEPARACAO:"Em Separação",CARREGADO:"Carregado",
  EM_ROTA:"Em Rota",ENTREGUE:"Entregue",FINALIZADO:"Finalizado",OCORRENCIA:"Ocorrência",
};

const TOOLTIP_STYLE = {
  contentStyle: { background:"#162030", border:"1px solid #273d58", borderRadius:8, color:"#f1f5f9", fontSize:12 },
  cursor: { fill:"rgba(26,92,219,0.05)" },
};

export default function RelatoriosPage() {
  const now = new Date();
  const [tab, setTab] = useState<"mensal"|"anual"|"motoristas"|"fornecedor">("mensal");
  const [ano, setAno] = useState(now.getFullYear());
  const [mes, setMes] = useState(now.getMonth() + 1);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [motoristaDetail, setMotoristaDetail] = useState<{ open: boolean; id: string; nome: string; entregas: any[]; loading: boolean }>({ open: false, id: "", nome: "", entregas: [], loading: false });

  // States do Relatório de Acerto
  const [motoristasList, setMotoristasList] = useState<any[]>([]);
  const [selectedMotoristaId, setSelectedMotoristaId] = useState("");
  const [selectedPeriodo, setSelectedPeriodo] = useState("semana");
  const [dataInicio, setDataInicio] = useState("");
  const [dataFim, setDataFim] = useState("");

  const fetchData = useCallback(async () => {
    // Aba fornecedor tem sua própria API/tela — não usa o /api/relatorios global
    if (tab === "fornecedor") {
      setLoading(false);
      setData(null);
      return;
    }
    setLoading(true);
    try {
      const params = new URLSearchParams({ tipo: tab, ano: String(ano), mes: String(mes) });
      const res = await fetch(`/api/relatorios?${params}`);
      if (!res.ok) {
        console.error("API Error:", res.status, res.statusText);
      }
      const text = await res.text();
      try {
        const json = JSON.parse(text);
        if (json.error) {
          console.error("API returned error:", json.error);
        }
        setData(json);
      } catch (err) {
        console.error("Failed to parse JSON:", text);
        setData({ error: "Failed to parse API response" });
      }
    } catch (err) {
      console.error("Fetch error:", err);
      setData({ error: String(err) });
    } finally {
      setLoading(false);
    }
  }, [tab, ano, mes]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Carregar motoristas ativos
  useEffect(() => {
    fetch("/api/motoristas?ativo=true")
      .then((res) => res.json())
      .then((data) => setMotoristasList(data || []))
      .catch((err) => console.error("Erro ao buscar motoristas:", err));
  }, []);

  const anos = Array.from({ length: 4 }, (_, i) => now.getFullYear() - i);

  async function handleMotoristaClick(motoristaId: string, nome: string) {
    setMotoristaDetail({ open: true, id: motoristaId, nome, entregas: [], loading: true });
    try {
      const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const inicio = ymd(new Date(ano, mes - 1, 1));
      const fim = ymd(new Date(ano, mes, 0));
      const res = await fetch(`/api/relatorios/motorista?motoristaId=${motoristaId}&inicio=${inicio}&fim=${fim}`);
      const entregas = await res.json();
      setMotoristaDetail({ open: true, id: motoristaId, nome, entregas, loading: false });
    } catch {
      setMotoristaDetail((prev) => ({ ...prev, loading: false }));
    }
  }

  function handleGerarRelatorioAcerto() {
    if (!selectedMotoristaId) {
      toast.error("Selecione um motorista");
      return;
    }

    // Retorna YYYY-MM-DD do fuso local (independente de timezone)
    const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

    let inicioStr = "";
    let fimStr = "";

    const hoje = new Date();

    if (selectedPeriodo === "semana") {
      const d = hoje.getDay();
      const seg = new Date(hoje);
      seg.setDate(hoje.getDate() - (d === 0 ? 6 : d - 1));
      const dom = new Date(seg);
      dom.setDate(seg.getDate() + 6);
      inicioStr = ymd(seg);
      fimStr = ymd(dom);
    } else if (selectedPeriodo === "semana_passada") {
      const d = hoje.getDay();
      const seg = new Date(hoje);
      seg.setDate(hoje.getDate() - (d === 0 ? 6 : d - 1) - 7);
      const dom = new Date(seg);
      dom.setDate(seg.getDate() + 6);
      inicioStr = ymd(seg);
      fimStr = ymd(dom);
    } else if (selectedPeriodo === "mes") {
      const y = hoje.getFullYear();
      const m = hoje.getMonth();
      inicioStr = ymd(new Date(y, m, 1));
      fimStr = ymd(new Date(y, m + 1, 0));
    } else if (selectedPeriodo === "mes_passada") {
      const y = hoje.getFullYear();
      const m = hoje.getMonth();
      inicioStr = ymd(new Date(y, m - 1, 1));
      fimStr = ymd(new Date(y, m, 0));
    } else if (selectedPeriodo === "personalizado") {
      if (!dataInicio || !dataFim) {
        toast.error("Selecione as datas de início e fim");
        return;
      }
      inicioStr = dataInicio;
      fimStr = dataFim;
    }

    window.open(`/imprimir/acerto-motorista?motoristaId=${selectedMotoristaId}&inicio=${inicioStr}&fim=${fimStr}`, "_blank");
  }

  return (
    <>
      <Topbar
        title="Relatórios"
        subtitle="Análise operacional e financeira"
        actions={
          <Button variant="ghost" size="sm">
            <Download size={14} /> Exportar
          </Button>
        }
      />

      <div className="flex-1 overflow-y-auto p-3 sm:p-6 space-y-4 sm:space-y-5">
        {/* Controls */}
        <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
          {/* Tabs */}
          <div className="abas-rolagem rounded-xl w-full sm:w-auto" style={{ border:"1px solid var(--border)" }}>
            {(["mensal","anual","motoristas","fornecedor"] as const).map((t) => (
              <button key={t} onClick={() => setTab(t)}
                className="flex-1 sm:flex-none px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold transition-all capitalize"
                style={{
                  background: tab === t ? "var(--accent)" : "var(--surface)",
                  color: tab === t ? "white" : "var(--text2)",
                  borderRight: t !== "fornecedor" ? "1px solid var(--border)" : "none",
                }}>
                {t === "mensal" ? "Mensal" : t === "anual" ? "Anual" : t === "motoristas" ? "Motoristas" : "Fornecedor"}
              </button>
            ))}
          </div>

          <div className="flex gap-2 w-full sm:w-auto">
            {/* Year */}
            <select value={ano} onChange={(e) => setAno(Number(e.target.value))}
              className="flex-1 sm:flex-none px-3 py-2 rounded-lg text-sm outline-none"
              style={{ background:"var(--surface2)", border:"1px solid var(--border)", color:"var(--text)" }}>
              {anos.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>

            {/* Month (only for mensal/motoristas) */}
            {tab !== "anual" && (
              <select value={mes} onChange={(e) => setMes(Number(e.target.value))}
                className="flex-1 sm:flex-none px-3 py-2 rounded-lg text-sm outline-none"
                style={{ background:"var(--surface2)", border:"1px solid var(--border)", color:"var(--text)" }}>
                {MESES.map((m, i) => <option key={i+1} value={i+1}>{m}</option>)}
              </select>
            )}
          </div>
        </div>

        {loading ? <Loading /> : data?.error ? (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="text-red-500 font-bold mb-2">Erro ao carregar os dados</div>
            <div className="text-sm" style={{ color: "var(--text3)" }}>{data.error}</div>
          </div>
        ) : (
          <>
            {/* ─── MENSAL ─────────────────────────────────────────────────── */}
            {tab === "mensal" && data && (
              <div className="space-y-5">
                {/* KPIs */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-4">
                  {[
                    { label:"Entregas", value: data.entregas, icon:"📦", color:"var(--accent)", desc: "Total de entregas registradas no período" },
                    { label:"Notas Fiscais", value: data.notas, icon:"📄", color:"#3b82f6", desc: "Total de notas fiscais emitidas no período" },
                    { label:"Receita Frete", value: formatCurrency(data.financeiro?._sum?.valorFrete??0), icon:"💰", color:"#10b981", desc: "Soma total dos valores de frete cobrados" },
                    { label:"Custo Motorista", value: formatCurrency(data.financeiro?._sum?.custoMotorista??0), icon:"🚛", color:"#ef4444", desc: "Soma total dos custos pagos aos motoristas" },
                    { label:"Margem", value: `${formatCurrency(data.financeiro?.margem??0)} (${data.financeiro?.margemPercent??0}%)`, icon:"📊", color: (data.financeiro?.margem??0)>=0?"#10b981":"#ef4444", desc: "Lucro bruto: Receita Frete subtraída do Custo Motorista" },
                    { label:"Taxa Entrega", value: `${data.financeiro?.taxaEntrega??0}%`, icon:"✅", color: (data.financeiro?.taxaEntrega??0)>=80?"#10b981":(data.financeiro?.taxaEntrega??0)>=60?"#f59e0b":"#ef4444", desc: "Porcentagem de entregas com status Entregue ou Finalizado" },
                  ].map((k) => (
                    <Card key={k.label} className="relative overflow-hidden py-3 sm:py-4 px-3 sm:px-5" title={k.desc}>
                      <div className="absolute top-0 left-0 right-0 h-0.5" style={{ background:k.color }} />
                      <div className="text-[9px] sm:text-[10px] font-mono uppercase tracking-widest mb-1 sm:mb-2 truncate" style={{ color:"var(--text3)" }}>{k.label}</div>
                      <div className="font-head text-lg sm:text-2xl font-black truncate" title={String(k.value)} style={{ color:k.color }}>{k.value}</div>
                      <div className="absolute right-2 sm:right-3 top-2 sm:top-3 text-xl sm:text-2xl opacity-10">{k.icon}</div>
                    </Card>
                  ))}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
                  {/* Status chart */}
                  <Card>
                    <div className="font-head text-sm font-bold mb-4">Entregas por Status</div>
                    <div className="flex items-center gap-3 sm:gap-4">
                      <ResponsiveContainer width={140} height={140}>
                        <PieChart>
                          <Pie data={data.porStatus} dataKey="_count" cx="50%" cy="50%" innerRadius={45} outerRadius={70} paddingAngle={3}>
                            {data.porStatus?.map((s: any, i: number) => (
                              <Cell key={i} fill={STATUS_COLORS[s.status] || "#64748b"} />
                            ))}
                          </Pie>
                          <Tooltip {...TOOLTIP_STYLE} formatter={(v: any) => [v, "Entregas"]} />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="flex-1 space-y-2">
                        {data.porStatus?.map((s: any) => (
                          <div key={s.status} className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: STATUS_COLORS[s.status]||"#64748b" }} />
                              <span className="text-xs" style={{ color:"var(--text2)" }}>{STATUS_LABELS[s.status]||s.status}</span>
                            </div>
                            <span className="font-mono text-xs font-bold">{s._count}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </Card>

                  {/* Top cidades */}
                  <Card>
                    <div className="font-head text-sm font-bold mb-4">Top 10 Cidades</div>
                    <ResponsiveContainer width="100%" height={200}>
                      <BarChart data={data.porCidade?.map((c: any) => ({ cidade: c.cidade, entregas: c._count }))}
                        layout="vertical" barSize={10}>
                        <XAxis type="number" tick={{ fontSize:10, fill:"var(--text3)" }} axisLine={false} tickLine={false} />
                        <YAxis type="category" dataKey="cidade" tick={{ fontSize:10, fill:"var(--text2)" }} width={90} axisLine={false} tickLine={false} />
                        <Tooltip {...TOOLTIP_STYLE} />
                        <Bar dataKey="entregas" fill="var(--accent)" radius={[0,4,4,0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </Card>
                </div>

                {/* Operacional */}
                <Card>
                  <div className="font-head text-sm font-bold mb-4">Resumo Operacional</div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-4">
                    {[
                      { l:"Peso Total", v: formatWeight(data.financeiro?.pesoTotal??0), c:"#3b82f6" },
                      { l:"Volumes", v: String(data.financeiro?.volumeTotal??0), c:"#8b5cf6" },
                      { l:"Ticket Médio", v: formatCurrency(data.financeiro?._avg?.valorFrete??0), c:"var(--accent)", sub:"Receita média por entrega" },
                      { l:"Ticket Líquido", v: formatCurrency(data.entregas > 0 ? (data.financeiro?.margem ?? 0) / data.entregas : 0), c:"#10b981", sub:"Lucro médio por entrega" },
                    ].map((item) => (
                      <div key={item.l} className="text-center p-3 sm:p-4 rounded-xl" title={item.sub} style={{ background:"var(--surface2)" }}>
                        <div className="font-head text-base sm:text-xl font-black truncate" title={String(item.v)} style={{ color:item.c }}>{item.v}</div>
                        <div className="text-[9px] sm:text-[10px] font-mono mt-1 truncate" style={{ color:"var(--text3)" }}>{item.l.toUpperCase()}</div>
                      </div>
                    ))}
                  </div>
                </Card>

                {/* Financeiro breakdown */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">
                  <Card className="lg:col-span-2">
                    <div className="font-head text-sm font-bold mb-4">Resumo Financeiro do Mês</div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-4">
                      {[
                        { l:"Frete Total", v: data.financeiro?._sum?.valorFrete??0, c:"#10b981", desc:"Soma total de todo o frete no período" },
                        { l:"Custo Motorista", v: data.financeiro?._sum?.custoMotorista??0, c:"#ef4444", desc:"Soma total de todos os custos com motoristas" },
                        { l:"Descarga", v: data.financeiro?._sum?.valorDescarga??0, c:"#3b82f6", desc:"Total gasto com taxas de descarga" },
                        { l:"Armazenagem", v: data.financeiro?._sum?.armazenagem??0, c:"#8b5cf6", desc:"Custos gerados com armazenagem de paletes" },
                        { l:"Adiantamentos", v: data.financeiro?._sum?.adiantamento??0, c:"#f59e0b", desc:"Total de adiantamentos pagos aos motoristas" },
                        { l:"Saldo Pendente", v: data.financeiro?._sum?.saldoPendente??0, c:((data.financeiro?._sum?.saldoPendente??0)>0)?"#ef4444":"#10b981", desc:"Total pendente para pagar aos motoristas" },
                      ].map((item) => (
                        <div key={item.l} className="text-center p-3 sm:p-4 rounded-xl" title={item.desc} style={{ background:"var(--surface2)" }}>
                          <div className="font-head text-sm sm:text-lg font-black truncate" title={formatCurrency(item.v)} style={{ color:item.c }}>{formatCurrency(item.v)}</div>
                          <div className="text-[9px] sm:text-[10px] font-mono mt-1 truncate" style={{ color:"var(--text3)" }}>{item.l.toUpperCase()}</div>
                        </div>
                      ))}
                    </div>
                  </Card>

                  <Card>
                    <div className="font-head text-sm font-bold mb-4 flex items-center justify-between">
                      <span>Maiores Descargas</span>
                      <DollarSign size={14} className="text-blue-500" />
                    </div>
                    <div className="space-y-3">
                      {data.detalheDescargas?.length > 0 ? (
                        data.detalheDescargas.map((d: any, i: number) => (
                          <div key={i} className="flex items-center justify-between gap-2 p-2 rounded-lg" style={{ background: "var(--surface2)" }}>
                            <div className="min-w-0">
                              <div className="text-[10px] font-mono font-bold text-blue-600">{d.ref}</div>
                              <div className="text-[11px] font-semibold truncate" style={{ color: "var(--text)" }}>{d.info}</div>
                              <div className="text-[9px]" style={{ color: "var(--text3)" }}>{formatDate(d.data)}</div>
                            </div>
                            <div className="font-mono text-xs font-black text-blue-600">{formatCurrency(d.valor)}</div>
                          </div>
                        ))
                      ) : (
                        <div className="py-10 text-center text-xs italic" style={{ color: "var(--text3)" }}>Nenhuma descarga registrada</div>
                      )}
                    </div>
                  </Card>
                </div>
              </div>
            )}

            {/* ─── ANUAL ──────────────────────────────────────────────────── */}
            {tab === "anual" && data && (
              <div className="space-y-4 sm:space-y-5">
                {/* Totais */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                  {[
                    { l:"Total Entregas", v: data.totalAnual?._count??0, c:"var(--accent)", suffix:"" },
                    { l:"Receita Anual", v: formatCurrency(data.totalAnual?._sum?.valorFrete??0), c:"#10b981", suffix:"" },
                    { l:"Peso Transportado", v: formatWeight(data.totalAnual?._sum?.pesoTotal??0), c:"#3b82f6", suffix:"" },
                  ].map((k) => (
                    <Card key={k.l} className="text-center py-4 sm:py-6">
                      <div className="text-[9px] sm:text-[10px] font-mono uppercase tracking-widest mb-1 sm:mb-2" style={{ color:"var(--text3)" }}>{k.l}</div>
                      <div className="font-head text-2xl sm:text-4xl font-black truncate" style={{ color:k.c }}>{k.v}</div>
                    </Card>
                  ))}
                </div>

                {/* Entregas por mês */}
                <Card>
                  <div className="font-head text-sm font-bold mb-4">Entregas por Mês — {ano}</div>
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={data.dadosMensais?.map((d: any) => ({ ...d, mes: MESES[d.mes-1] }))}>
                      <XAxis dataKey="mes" tick={{ fontSize:11, fill:"var(--text3)", fontFamily:"IBM Plex Mono" }} axisLine={false} tickLine={false} />
                      <YAxis hide />
                      <Tooltip {...TOOLTIP_STYLE} />
                      <Bar dataKey="entregas" fill="var(--accent)" radius={[4,4,0,0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </Card>

                {/* Receita mensal */}
                <Card>
                  <div className="font-head text-sm font-bold mb-4">Receita de Frete por Mês — {ano}</div>
                  <ResponsiveContainer width="100%" height={220}>
                    <LineChart data={data.dadosMensais?.map((d: any) => ({ ...d, mes: MESES[d.mes-1] }))}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e2d42" />
                      <XAxis dataKey="mes" tick={{ fontSize:11, fill:"var(--text3)", fontFamily:"IBM Plex Mono" }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize:10, fill:"var(--text3)" }} tickFormatter={(v) => `R$${(v/1000).toFixed(0)}k`} axisLine={false} tickLine={false} />
                      <Tooltip {...TOOLTIP_STYLE} formatter={(v: any) => [formatCurrency(v), "Receita"]} />
                      <Line type="monotone" dataKey="frete" stroke="#10b981" strokeWidth={2.5} dot={{ fill:"#10b981", r:4 }} activeDot={{ r:6 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </Card>
              </div>
            )}

            {/* ─── MOTORISTAS ─────────────────────────────────────────────── */}
            {tab === "motoristas" && data && (
              <div className="space-y-4 sm:space-y-5">
                {/* Gerador de Relatório de Acerto */}
                <Card className="p-4 sm:p-5">
                  <div className="font-head text-sm font-bold mb-3 sm:mb-4 flex items-center gap-2">
                    <Truck size={16} className="text-blue-600" />
                    <span>Geração de Relatório de Acerto para Assinatura</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3 sm:gap-4 items-end">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold" style={{ color: "var(--text2)" }}>Selecionar Motorista</label>
                      <select
                        value={selectedMotoristaId}
                        onChange={(e) => setSelectedMotoristaId(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg text-sm outline-none"
                        style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }}
                      >
                        <option value="">Selecione...</option>
                        {motoristasList.map((m: any) => (
                          <option key={m.id} value={m.id}>{m.nome}</option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold" style={{ color: "var(--text2)" }}>Período</label>
                      <select
                        value={selectedPeriodo}
                        onChange={(e) => setSelectedPeriodo(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg text-sm outline-none"
                        style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }}
                      >
                        <option value="semana">Esta Semana</option>
                        <option value="semana_passada">Semana Passada</option>
                        <option value="mes">Este Mês</option>
                        <option value="mes_passada">Mês Passado</option>
                        <option value="personalizado">Período Personalizado</option>
                      </select>
                    </div>

                    {selectedPeriodo === "personalizado" ? (
                      <>
                        <div className="flex flex-col gap-1.5 animate-fadeIn">
                          <label className="text-xs font-semibold" style={{ color: "var(--text2)" }}>De</label>
                          <input
                            type="date"
                            value={dataInicio}
                            onChange={(e) => setDataInicio(e.target.value)}
                            className="w-full px-3 py-1.5 rounded-lg text-sm outline-none"
                            style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }}
                          />
                        </div>
                        <div className="flex flex-col gap-1.5 animate-fadeIn">
                          <label className="text-xs font-semibold" style={{ color: "var(--text2)" }}>Até</label>
                          <input
                            type="date"
                            value={dataFim}
                            onChange={(e) => setDataFim(e.target.value)}
                            className="w-full px-3 py-1.5 rounded-lg text-sm outline-none"
                            style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }}
                          />
                        </div>
                      </>
                    ) : (
                      <div className="md:col-span-2 hidden md:block" />
                    )}

                    <div className={selectedPeriodo === "personalizado" ? "md:col-span-4 flex justify-end" : "md:col-span-2 flex justify-end"}>
                      <Button onClick={handleGerarRelatorioAcerto} className="w-full md:w-auto">
                        <Download size={14} className="mr-1.5" /> Gerar para Impressão
                      </Button>
                    </div>
                  </div>
                </Card>

                {/* Mobile card list */}
                <Card className="lg:hidden">
                  <div className="font-head text-sm font-bold mb-4">Ranking — {MESES[mes-1]}/{ano}</div>
                  {(!data.ranking || data.ranking.length === 0) ? (
                    <div className="py-8 text-center text-sm" style={{ color: "var(--text3)" }}>Nenhum dado</div>
                  ) : (
                    <div className="space-y-2">
                      {data.ranking.map((m: any, i: number) => {
                        const taxa = m.totalEntregas > 0 ? Math.round((m.entregues/m.totalEntregas)*100) : 0;
                        return (
                          <div key={m.id} onClick={() => handleMotoristaClick(m.id, m.nome)}
                            className="p-3 rounded-lg cursor-pointer transition-all hover:-translate-y-0.5"
                            style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex items-center gap-2 min-w-0 flex-1">
                                <span className="font-head font-black text-lg flex-shrink-0" style={{ color: i<3 ? ["#f59e0b","#94a3b8","#cd7c3a"][i] : "var(--text3)" }}>
                                  {i+1}
                                </span>
                                <span className="font-semibold text-sm truncate">{m.nome}</span>
                              </div>
                              <ChevronRight size={14} className="text-slate-500 flex-shrink-0" />
                            </div>
                            <div className="grid grid-cols-3 gap-2 text-[10px] font-mono mb-2">
                              <div><span style={{ color:"var(--text3)" }}>Entregas</span><div className="text-sm font-bold" style={{ color:"var(--text)" }}>{m.totalEntregas}</div></div>
                              <div><span style={{ color:"var(--text3)" }}>Entregues</span><div className="text-sm font-bold" style={{ color:"#10b981" }}>{m.entregues}</div></div>
                              <div><span style={{ color:"var(--text3)" }}>Ocorr.</span><div className="text-sm font-bold" style={{ color: m.ocorrencias>0?"#ef4444":"var(--text3)" }}>{m.ocorrencias}</div></div>
                            </div>
                            <div className="grid grid-cols-2 gap-2 text-[10px] font-mono mb-2">
                              <div><span style={{ color:"var(--text3)" }}>Frete</span><div className="text-xs font-bold" style={{ color:"#10b981" }}>{formatCurrency(m.frete)}</div></div>
                              <div><span style={{ color:"var(--text3)" }}>Saldo</span><div className="text-xs font-bold" style={{ color: (m.saldo||0)>0?"#ef4444":"#10b981" }}>{formatCurrency(m.saldo)}</div></div>
                            </div>
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-1.5 rounded-full" style={{ background:"var(--surface)" }}>
                                <div className="h-full rounded-full" style={{ width:`${taxa}%`, background: taxa>=90?"#10b981":taxa>=70?"#f59e0b":"#ef4444" }} />
                              </div>
                              <span className="text-[10px] font-mono w-8" style={{ color:"var(--text2)" }}>{taxa}%</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </Card>

                {/* Desktop table */}
                <Card className="hidden lg:block">
                  <div className="font-head text-sm font-bold mb-5">Ranking de Motoristas — {MESES[mes-1]}/{ano}</div>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse">
                      <thead>
                        <tr>
                          {["#","Motorista","Entregas","Rotas","Entregues","Ocorrências","Peso","Frete Cliente","Vlr Motorista","Descarga","Adiantamento","Saldo","Taxa"].map((h) => (
                            <th key={h} className="text-left px-3 py-2.5 text-[10px] uppercase tracking-wider font-normal font-mono"
                              style={{ color:"var(--text3)", borderBottom:"1px solid var(--border)" }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {data.ranking?.map((m: any, i: number) => {
                          const taxa = m.totalEntregas > 0 ? Math.round((m.entregues/m.totalEntregas)*100) : 0;
                          return (
                            <tr key={m.id} onClick={() => handleMotoristaClick(m.id, m.nome)} className="hover:bg-[#1e293b] transition-colors cursor-pointer" style={{ borderBottom:"1px solid var(--border)" }}>
                              <td className="px-3 py-3">
                                <span className="font-head font-black text-lg" style={{ color: i<3 ? ["#f59e0b","#94a3b8","#cd7c3a"][i] : "var(--text3)" }}>
                                  {i+1}
                                </span>
                              </td>
                              <td className="px-3 py-3 font-semibold text-sm">
                                <div className="flex items-center gap-2">
                                  {m.nome}
                                  <ChevronRight size={14} className="text-slate-500 opacity-0 group-hover:opacity-100" />
                                </div>
                              </td>
                              <td className="px-3 py-3 font-mono text-sm">{m.totalEntregas}</td>
                              <td className="px-3 py-3 font-mono text-sm" style={{ color:"#8b5cf6" }}>{m.rotas || 0}</td>
                              <td className="px-3 py-3 font-mono text-sm" style={{ color:"#10b981" }}>{m.entregues}</td>
                              <td className="px-3 py-3 font-mono text-sm" style={{ color: m.ocorrencias>0?"#ef4444":"var(--text3)" }}>{m.ocorrencias}</td>
                              <td className="px-3 py-3 font-mono text-xs" style={{ color:"var(--text2)" }}>{formatWeight(m.peso)}</td>
                              <td className="px-3 py-3 font-mono text-xs" style={{ color:"#10b981" }}>{formatCurrency(m.frete)}</td>
                              <td className="px-3 py-3 font-mono text-xs" style={{ color:"#3b82f6" }}>{formatCurrency(m.valorMotorista)}</td>
                              <td className="px-3 py-3 font-mono text-xs" style={{ color:"#8b5cf6" }}>{formatCurrency(m.descarga)}</td>
                              <td className="px-3 py-3 font-mono text-xs" style={{ color:"#f59e0b" }}>{formatCurrency(m.adiantamento)}</td>
                              <td className="px-3 py-3 font-mono text-xs font-bold" style={{ color: (m.saldo||0)>0?"#ef4444":"#10b981" }}>{formatCurrency(m.saldo)}</td>
                              <td className="px-3 py-3">
                                <div className="flex items-center gap-2">
                                  <div className="flex-1 h-1.5 rounded-full" style={{ background:"var(--surface2)" }}>
                                    <div className="h-full rounded-full" style={{ width:`${taxa}%`, background: taxa>=90?"#10b981":taxa>=70?"#f59e0b":"#ef4444" }} />
                                  </div>
                                  <span className="text-[10px] font-mono w-8" style={{ color:"var(--text2)" }}>{taxa}%</span>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                        {(!data.ranking || data.ranking.length === 0) && (
                          <tr><td colSpan={12} className="px-4 py-10 text-center text-sm" style={{ color:"var(--text3)" }}>
                            Nenhum dado para o período selecionado
                          </td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </Card>

                {/* Comparativo bar */}
                {data.ranking?.length > 0 && (
                  <Card>
                    <div className="font-head text-sm font-bold mb-4">Comparativo de Entregas</div>
                    <ResponsiveContainer width="100%" height={200}>
                      <BarChart data={data.ranking.slice(0,8)} layout="vertical" barSize={12}>
                        <XAxis type="number" tick={{ fontSize:10, fill:"var(--text3)" }} axisLine={false} tickLine={false} />
                        <YAxis type="category" dataKey="nome" tick={{ fontSize:11, fill:"var(--text2)" }} width={120} axisLine={false} tickLine={false} />
                        <Tooltip {...TOOLTIP_STYLE} />
                        <Bar dataKey="totalEntregas" name="Total" fill="#1a5cdb" radius={[0,4,4,0]} />
                        <Bar dataKey="entregues" name="Entregues" fill="#10b981" radius={[0,4,4,0]} />
                        <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize:11 }} />
                      </BarChart>
                    </ResponsiveContainer>
                  </Card>
                )}
              </div>
            )}

            {/* ─── FORNECEDOR ────────────────────────────────────────────── */}
            {tab === "fornecedor" && (
              <FornecedorTab />
            )}
          </>
        )}
      </div>

      {/* Motorista Detail Modal */}
      {motoristaDetail.open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" style={{ background: "rgba(0,0,0,.5)" }}>
          <div className="w-full sm:max-w-5xl max-h-[95vh] sm:max-h-[90vh] rounded-t-2xl sm:rounded-2xl shadow-2xl flex flex-col animate-fadeIn" style={{ background: "var(--surface)" }}>
            {/* Header */}
            <div className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4 border-b" style={{ borderColor: "var(--border)" }}>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: "rgba(26,92,219,.1)" }}>
                  <Truck size={18} className="text-blue-600" />
                </div>
                <div>
                  <div className="font-bold text-sm" style={{ color: "var(--text)" }}>{motoristaDetail.nome}</div>
                  <div className="text-[10px] font-mono" style={{ color: "var(--text3)" }}>
                    Entregas de {MESES[mes-1]}/{ano}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="ghost" onClick={() => {
                  const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
                  const inicio = ymd(new Date(ano, mes - 1, 1));
                  const fim = ymd(new Date(ano, mes, 0));
                  window.open(`/imprimir/acerto-motorista?motoristaId=${motoristaDetail.id}&inicio=${inicio}&fim=${fim}`, "_blank");
                }}>
                  <Download size={12} className="mr-1" /> Imprimir Acerto
                </Button>
                <button onClick={() => setMotoristaDetail({ open: false, id: "", nome: "", entregas: [], loading: false })}
                  className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                  <X size={18} className="text-slate-400" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-auto p-3 sm:p-5">
              {motoristaDetail.loading ? (
                <div className="flex items-center justify-center py-16"><Loading /></div>
              ) : motoristaDetail.entregas.length === 0 ? (
                <div className="text-center py-16 text-sm" style={{ color: "var(--text3)" }}>Nenhuma entrega no período</div>
              ) : (
                <>
                  {/* KPIs */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 sm:gap-3 mb-4 sm:mb-5">
                    {(() => {
                      const items = motoristaDetail.entregas;
                      const totalFrete = items.reduce((s: number, x: any) => s + (x.valorFrete || 0), 0);
                      const totalMotorista = items.reduce((s: number, x: any) => s + (x.valorMotorista || 0), 0);
                      const totalDescarga = items.reduce((s: number, x: any) => s + (x.valorDescarga || 0), 0);
                      const totalAdiantamento = items.reduce((s: number, x: any) => s + (x.adiantamento || 0), 0);
                      const totalSaldo = items.reduce((s: number, x: any) => s + (x.saldoMotorista || 0), 0);
                      const diretas = items.filter((x: any) => x.tipo === "DIRETA").length;
                      const rotas = items.filter((x: any) => x.tipo === "ROTA").length;
                      return [
                        { l: `${diretas} Diretas / ${rotas} Rotas`, v: String(items.length), c: "var(--accent)" },
                        { l: "Frete Total", v: formatCurrency(totalFrete), c: "#10b981" },
                        { l: "Pago Motorista", v: formatCurrency(totalMotorista), c: "#3b82f6" },
                        { l: "Descargas", v: formatCurrency(totalDescarga), c: "#8b5cf6" },
                        { l: "Adiantamentos", v: formatCurrency(totalAdiantamento), c: "#f59e0b" },
                        { l: "Saldo Pendente", v: formatCurrency(totalSaldo), c: totalSaldo > 0 ? "#ef4444" : "#10b981" },
                      ].map((k) => (
                        <div key={k.l} className="text-center p-2 sm:p-3 rounded-xl" style={{ background: "var(--surface2)" }}>
                          <div className="font-head text-sm sm:text-lg font-black truncate" style={{ color: k.c }}>{k.v}</div>
                          <div className="text-[8px] sm:text-[9px] font-mono mt-0.5 uppercase truncate" style={{ color: "var(--text3)" }}>{k.l}</div>
                        </div>
                      ));
                    })()}
                  </div>

                  {/* Table */}
                  <div className="overflow-x-auto rounded-xl border" style={{ borderColor: "var(--border)" }}>
                    <table className="w-full border-collapse">
                      <thead>
                        <tr>
                          {["Tipo", "Código", "Cliente / Rota", "Cidade", "Data", "Status", "Peso", "Frete", "Motorista", "Descarga", "Adiant.", "Saldo"].map((h) => (
                            <th key={h} className="text-left px-3 py-2.5 text-[9px] uppercase tracking-wider font-normal font-mono"
                              style={{ color: "var(--text3)", background: "var(--surface2)", borderBottom: "1px solid var(--border)" }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {motoristaDetail.entregas.map((e: any) => (
                          <tr key={e.id} className="hover:bg-[#1e293b] transition-colors" style={{
                            borderBottom: "1px solid var(--border)",
                            background: e.tipo === "ROTA" ? "rgba(139,92,246,.04)" : undefined,
                          }}>
                            <td className="px-3 py-2.5">
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{
                                background: e.tipo === "ROTA" ? "rgba(139,92,246,.1)" : "rgba(26,92,219,.1)",
                                color: e.tipo === "ROTA" ? "#8b5cf6" : "#1a5cdb",
                              }}>{e.tipo === "ROTA" ? "Rota" : "Direta"}</span>
                            </td>
                            <td className="px-3 py-2.5 font-mono text-xs font-bold" style={{ color: "var(--accent)" }}>{e.codigo}</td>
                            <td className="px-3 py-2.5 text-xs font-medium max-w-[180px] truncate">{e.razaoSocial}</td>
                            <td className="px-3 py-2.5 text-xs" style={{ color: "var(--text2)" }}>
                              {e.cidade ? <div className="flex items-center gap-1"><MapPin size={10} />{e.cidade}{e.uf ? ` - ${e.uf}` : ""}</div> : "—"}
                            </td>
                            <td className="px-3 py-2.5 font-mono text-xs" style={{ color: "var(--text2)" }}>
                              {e.dataAgendada ? formatDate(e.dataAgendada) : "—"}
                            </td>
                            <td className="px-3 py-2.5">
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{
                                background: STATUS_COLORS[e.status] ? `${STATUS_COLORS[e.status]}20` : "var(--surface2)",
                                color: STATUS_COLORS[e.status] || "var(--text3)",
                              }}>{STATUS_LABELS[e.status] || e.status}</span>
                            </td>
                            <td className="px-3 py-2.5 font-mono text-xs" style={{ color: "var(--text2)" }}>{formatWeight(e.pesoTotal)}</td>
                            <td className="px-3 py-2.5 font-mono text-xs" style={{ color: "#10b981" }}>{formatCurrency(e.valorFrete)}</td>
                            <td className="px-3 py-2.5 font-mono text-xs" style={{ color: "#3b82f6" }}>{formatCurrency(e.valorMotorista || 0)}</td>
                            <td className="px-3 py-2.5 font-mono text-xs" style={{ color: "#8b5cf6" }}>{formatCurrency(e.valorDescarga || 0)}</td>
                            <td className="px-3 py-2.5 font-mono text-xs" style={{ color: "#f59e0b" }}>{formatCurrency(e.adiantamentoMotorista || 0)}</td>
                            <td className="px-3 py-2.5 font-mono text-xs font-bold" style={{ color: (e.saldoMotorista || 0) > 0 ? "#ef4444" : "#10b981" }}>
                              {formatCurrency(e.saldoMotorista || 0)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr style={{ borderTop: "2px solid var(--border)", background: "var(--surface2)" }}>
                          <td colSpan={6} className="px-3 py-3 text-[10px] font-mono font-bold uppercase" style={{ color: "var(--text3)" }}>Totais</td>
                          <td className="px-3 py-3 font-mono text-xs font-bold">{formatWeight(motoristaDetail.entregas.reduce((s: number, x: any) => s + (x.pesoTotal || 0), 0))}</td>
                          <td className="px-3 py-3 font-mono text-xs font-bold" style={{ color: "#10b981" }}>{formatCurrency(motoristaDetail.entregas.reduce((s: number, x: any) => s + (x.valorFrete || 0), 0))}</td>
                          <td className="px-3 py-3 font-mono text-xs font-bold" style={{ color: "#3b82f6" }}>{formatCurrency(motoristaDetail.entregas.reduce((s: number, x: any) => s + (x.valorMotorista || 0), 0))}</td>
                          <td className="px-3 py-3 font-mono text-xs font-bold" style={{ color: "#8b5cf6" }}>{formatCurrency(motoristaDetail.entregas.reduce((s: number, x: any) => s + (x.valorDescarga || 0), 0))}</td>
                          <td className="px-3 py-3 font-mono text-xs font-bold" style={{ color: "#f59e0b" }}>{formatCurrency(motoristaDetail.entregas.reduce((s: number, x: any) => s + (x.adiantamentoMotorista || 0), 0))}</td>
                          <td className="px-3 py-3 font-mono text-xs font-bold" style={{ color: motoristaDetail.entregas.reduce((s: number, x: any) => s + (x.saldoMotorista || 0), 0) > 0 ? "#ef4444" : "#10b981" }}>
                            {formatCurrency(motoristaDetail.entregas.reduce((s: number, x: any) => s + (x.saldoMotorista || 0), 0))}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// ═══════════════════════════════════════════════════════════════
// FornecedorTab — Relatório de NFs por fornecedor
// ═══════════════════════════════════════════════════════════════

interface FornecedorOpcao {
  cnpj: string;
  nome: string;
  totalNotas: number;
}

interface FornecedorItem {
  id: string;
  numero: string;
  serie: string | null;
  dataEmissao: string;
  valorNota: number;
  pesoBruto: number;
  volumes: number;
  destinatario: { cnpj: string; razaoSocial: string; cidade: string; uf: string | null };
  entrega: {
    id: string;
    codigo: string;
    status: string;
    dataChegada: string | null;
    dataAgendada: string | null;
    dataEntrega: string | null;
    diasArmazenagem: number;
    quantidadePaletes: number;
    valorArmazenagem: number;
    valorFrete: number;
    valorDescarga: number;
    motorista: string | null;
    observacoes: string | null;
  } | null;
  tipo: "SEM_ENTREGA" | "ENTREGUE" | "REENTREGA" | "ARMAZENADA" | "OCORRENCIA";
  diasArmazenados: number | null;
}

interface FornecedorData {
  fornecedor: { cnpj: string; nome: string };
  periodo: { inicio: string | null; fim: string | null };
  modo?: "periodo" | "armazem";
  itens: FornecedorItem[];
  kpis: {
    totalNotas: number;
    entregues: number;
    reentregas: number;
    armazenadas: number;
    ocorrencias: number;
    semEntrega: number;
    valorTotalArmazenagem: number;
    valorTotalFrete: number;
    valorTotalDescarga: number;
    valorTotalNotas: number;
    pesoTotal: number;
    volumesTotal: number;
    valorArmazenagemPendente: number;
  };
}

const TIPO_META: Record<string, { label: string; color: string; bg: string }> = {
  ENTREGUE:    { label: "Entregue",       color: "#059669", bg: "rgba(5,150,105,.12)" },
  REENTREGA:   { label: "Reentrega",      color: "#2563eb", bg: "rgba(37,99,235,.12)" },
  ARMAZENADA:  { label: "Armazenada",     color: "#d97706", bg: "rgba(217,119,6,.12)" },
  OCORRENCIA:  { label: "Ocorrência",     color: "#dc2626", bg: "rgba(220,38,38,.12)" },
  SEM_ENTREGA: { label: "Sem entrega",    color: "#6b7280", bg: "rgba(107,114,128,.12)" },
};

function FornecedorTab() {
  const hoje = new Date();
  const [fornecedores, setFornecedores] = useState<FornecedorOpcao[]>([]);
  const [selectedCnpj, setSelectedCnpj] = useState("");
  const [inicio, setInicio] = useState(() => {
    const d = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  });
  const [fim, setFim] = useState(() => {
    const d = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  });
  const [data, setData] = useState<FornecedorData | null>(null);
  const [loading, setLoading] = useState(false);
  const [filtrosTipo, setFiltrosTipo] = useState<Set<string>>(new Set());
  const [filtroBusca, setFiltroBusca] = useState("");
  const [modo, setModo] = useState<"periodo" | "armazem">("periodo");

  // Carrega lista de fornecedores
  useEffect(() => {
    fetch("/api/relatorios/fornecedor?fornecedores=true")
      .then((r) => r.json())
      .then((r) => setFornecedores(r.fornecedores || []));
  }, []);

  const carregar = useCallback(async () => {
    if (!selectedCnpj) {
      toast.error("Selecione um fornecedor");
      return;
    }
    setLoading(true);
    try {
      const params = new URLSearchParams({ cnpj: selectedCnpj });
      if (modo === "armazem") {
        params.set("modo", "armazem");
      } else {
        params.set("inicio", inicio);
        params.set("fim", fim);
      }
      const res = await fetch(`/api/relatorios/fornecedor?${params}`);
      if (res.ok) setData(await res.json());
      else toast.error("Erro ao carregar relatório");
    } finally { setLoading(false); }
  }, [selectedCnpj, inicio, fim, modo]);

  const itensFiltrados = (data?.itens || []).filter((i) => {
    if (filtrosTipo.size > 0 && !filtrosTipo.has(i.tipo)) return false;
    if (filtroBusca) {
      const q = filtroBusca.toLowerCase();
      return (
        i.numero.toLowerCase().includes(q) ||
        i.destinatario.razaoSocial.toLowerCase().includes(q) ||
        (i.destinatario.cidade || "").toLowerCase().includes(q) ||
        (i.entrega?.codigo || "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  function toggleFiltro(tipo: string) {
    const next = new Set(filtrosTipo);
    if (next.has(tipo)) next.delete(tipo);
    else next.add(tipo);
    setFiltrosTipo(next);
  }

  function imprimirRelatorio() {
    if (!data) return;
    const win = window.open("", "_blank");
    if (!win) { toast.error("Bloqueado pelo navegador. Habilite pop-ups."); return; }
    const fmtCur = (v: number) => (v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
    const fmtWt = (v: number) => v >= 1000 ? `${(v / 1000).toFixed(2).replace(".", ",")}t` : `${(v || 0).toLocaleString("pt-BR")}kg`;
    const fmtDt = (d: string | null | undefined) => d ? new Date(d).toLocaleDateString("pt-BR") : "—";
    const totPeso = itensFiltrados.reduce((s, i) => s + (i.pesoBruto || 0), 0);
    const totArmaz = itensFiltrados.reduce((s, i) => s + (i.entrega?.valorArmazenagem || 0), 0);
    const totFrete = itensFiltrados.reduce((s, i) => s + (i.entrega?.valorFrete || 0), 0);
    const rows = itensFiltrados.map((i) => `
      <tr>
        <td class="badge" style="background:${TIPO_META[i.tipo].bg};color:${TIPO_META[i.tipo].color}">${TIPO_META[i.tipo].label}</td>
        <td class="mono">${escapeHtml(i.numero)}${i.serie ? "/" + escapeHtml(i.serie) : ""}</td>
        <td class="mono">${fmtDt(i.dataEmissao)}</td>
        <td class="trunc">${escapeHtml(i.destinatario.razaoSocial)}</td>
        <td class="trunc">${escapeHtml(i.destinatario.cidade || "")}${i.destinatario.uf ? "-" + escapeHtml(i.destinatario.uf) : ""}</td>
        <td class="mono">${fmtDt(i.entrega?.dataChegada)}</td>
        <td class="mono">${fmtDt(i.entrega?.dataEntrega)}</td>
        <td class="mono center">${i.diasArmazenados ?? "—"}</td>
        <td class="mono center">${i.entrega?.quantidadePaletes || 0}</td>
        <td class="mono">${fmtWt(i.pesoBruto)}</td>
        <td class="mono right" style="color:#d97706">${fmtCur(i.entrega?.valorArmazenagem || 0)}</td>
        <td class="mono right" style="color:#059669">${fmtCur(i.entrega?.valorFrete || 0)}</td>
      </tr>
    `).join("");
    const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
      <title>Relatório ${escapeHtml(data.fornecedor.nome)}</title>
      <style>
        @page { size: A4 landscape; margin: 8mm; }
        * { box-sizing: border-box; }
        body { font-family: Arial, sans-serif; font-size: 9px; color: #000; margin: 0; padding: 0; }
        h1 { font-size: 14px; margin: 0 0 2px 0; text-align: center; }
        .sub { font-size: 10px; text-align: center; margin-bottom: 4px; color: #333; }
        .periodo { font-size: 9px; text-align: center; margin-bottom: 8px; color: #666; }
        .kpis { display: grid; grid-template-columns: repeat(6, 1fr); gap: 4px; margin-bottom: 8px; }
        .kpi { border: 1px solid #ccc; padding: 4px 6px; border-radius: 4px; text-align: center; }
        .kpi .v { font-size: 12px; font-weight: bold; }
        .kpi .l { font-size: 7px; color: #666; text-transform: uppercase; letter-spacing: 0.5px; }
        table { width: 100%; border-collapse: collapse; font-size: 8.5px; }
        thead th { background: #f0f0f0; text-align: left; padding: 4px 5px; border: 1px solid #999; font-weight: bold; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        tbody td { padding: 3px 5px; border: 1px solid #ddd; }
        tfoot td { padding: 4px 5px; border: 1px solid #999; background: #f0f0f0; font-weight: bold; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .mono { font-family: 'Courier New', monospace; }
        .center { text-align: center; }
        .right { text-align: right; }
        .trunc { max-width: 140px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .badge { font-size: 8px; font-weight: bold; padding: 1px 4px; border-radius: 3px; text-align: center; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .print-btn { margin: 8px; padding: 8px 20px; background: #1a5cdb; color: white; border: none; border-radius: 6px; font-weight: bold; cursor: pointer; font-size: 12px; }
        @media print { .print-btn { display: none; } }
      </style></head><body>
      <button class="print-btn" onclick="window.print()">Imprimir</button>
      <h1>Relatório por Fornecedor${data.modo === "armazem" ? " — Cargas em Armazém" : ""}</h1>
      <div class="sub">${escapeHtml(data.fornecedor.nome)}</div>
      <div class="periodo">${data.modo === "armazem" ? `Situação atual do CD (snapshot em ${new Date().toLocaleDateString("pt-BR")})` : `Período: ${escapeHtml(data.periodo.inicio || "")} a ${escapeHtml(data.periodo.fim || "")} · Emitido em ${new Date().toLocaleDateString("pt-BR")}`}</div>
      <div class="kpis">
        <div class="kpi"><div class="v">${data.kpis.totalNotas}</div><div class="l">Total NFs</div></div>
        <div class="kpi"><div class="v" style="color:#059669">${data.kpis.entregues}</div><div class="l">Entregues</div></div>
        <div class="kpi"><div class="v" style="color:#2563eb">${data.kpis.reentregas}</div><div class="l">Reentregas</div></div>
        <div class="kpi"><div class="v" style="color:#d97706">${data.kpis.armazenadas}</div><div class="l">Armazenadas</div></div>
        <div class="kpi"><div class="v" style="color:#dc2626">${data.kpis.ocorrencias}</div><div class="l">Ocorrências</div></div>
        <div class="kpi"><div class="v" style="color:#6b7280">${data.kpis.semEntrega}</div><div class="l">Sem Entrega</div></div>
      </div>
      <div class="kpis" style="grid-template-columns: repeat(4, 1fr);">
        <div class="kpi"><div class="v" style="color:#d97706">${fmtCur(data.kpis.valorTotalArmazenagem)}</div><div class="l">Total Armazenagem</div></div>
        <div class="kpi"><div class="v" style="color:#dc2626">${fmtCur(data.kpis.valorArmazenagemPendente)}</div><div class="l">Armaz. Pendente</div></div>
        <div class="kpi"><div class="v" style="color:#059669">${fmtCur(data.kpis.valorTotalFrete)}</div><div class="l">Total Frete</div></div>
        <div class="kpi"><div class="v" style="color:#2563eb">${fmtCur(data.kpis.valorTotalNotas)}</div><div class="l">Valor das Notas</div></div>
      </div>
      <table>
        <thead><tr>
          <th>Tipo</th><th>NF</th><th>Emissão</th><th>Cliente</th><th>Cidade</th>
          <th>Chegada</th><th>Entrega</th><th>Dias</th><th>Pal.</th><th>Peso</th>
          <th class="right">R$ Armaz.</th><th class="right">R$ Frete</th>
        </tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr>
          <td colspan="9" class="right">Totais (${itensFiltrados.length} NFs):</td>
          <td class="mono">${fmtWt(totPeso)}</td>
          <td class="mono right" style="color:#d97706">${fmtCur(totArmaz)}</td>
          <td class="mono right" style="color:#059669">${fmtCur(totFrete)}</td>
        </tr></tfoot>
      </table>
      </body></html>`;
    win.document.write(html);
    win.document.close();
  }

  function exportarCSV() {
    if (!data || itensFiltrados.length === 0) return;
    const linhas = [
      ["Tipo","NF","Serie","Emissao","Cliente","CNPJ Cliente","Cidade","UF","Chegada","Agendado","Entrega","Dias Armazenados","Dias Cobraveis","Dias Free","Paletes","Valor/Palete/Dia","Peso (kg)","Volumes","Valor Nota","R$ Armazenagem","R$ Frete","R$ Descarga","Codigo Entrega","Motorista","Observacoes"],
    ];
    for (const i of itensFiltrados) {
      const t = TIPO_META[i.tipo]?.label || i.tipo;
      linhas.push([
        t,
        i.numero,
        i.serie || "",
        i.dataEmissao ? new Date(i.dataEmissao).toLocaleDateString("pt-BR") : "",
        i.destinatario.razaoSocial,
        i.destinatario.cnpj,
        i.destinatario.cidade,
        i.destinatario.uf || "",
        i.entrega?.dataChegada ? new Date(i.entrega.dataChegada).toLocaleDateString("pt-BR") : "",
        i.entrega?.dataAgendada ? new Date(i.entrega.dataAgendada).toLocaleDateString("pt-BR") : "",
        i.entrega?.dataEntrega ? new Date(i.entrega.dataEntrega).toLocaleDateString("pt-BR") : "",
        String(i.diasArmazenados ?? ""),
        String((i.entrega as any)?.diasCobraveis ?? ""),
        String((i.entrega as any)?.diasFree ?? ""),
        String(i.entrega?.quantidadePaletes ?? ""),
        String((i.entrega as any)?.valorPaleteDia ?? "").replace(".", ","),
        String(i.pesoBruto ?? "").replace(".", ","),
        String(i.volumes ?? ""),
        String(i.valorNota ?? "").replace(".", ","),
        String(i.entrega?.valorArmazenagem ?? 0).replace(".", ","),
        String(i.entrega?.valorFrete ?? 0).replace(".", ","),
        String(i.entrega?.valorDescarga ?? 0).replace(".", ","),
        i.entrega?.codigo || "",
        i.entrega?.motorista || "",
        (i.entrega?.observacoes || "").replace(/[\r\n]+/g, " "),
      ]);
    }
    const csv = linhas.map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\n");
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const nome = (data.fornecedor.nome || "fornecedor").replace(/[^a-z0-9]+/gi, "_").slice(0, 30);
    const sufixo = data.modo === "armazem"
      ? `armazem_${new Date().toISOString().slice(0, 10)}`
      : `${data.periodo.inicio || "inicio"}_${data.periodo.fim || "fim"}`;
    a.download = `relatorio_${nome}_${sufixo}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      {/* Toggle Modo */}
      <Card className="space-y-3">
        <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--text2)" }}>Tipo de Relatório</div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setModo("periodo")}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border-2 text-sm font-bold transition-all"
            style={{
              background: modo === "periodo" ? "var(--accent)" : "transparent",
              color: modo === "periodo" ? "white" : "var(--text)",
              borderColor: "var(--accent)",
            }}
          >
            <Package size={14} /> Por Período
          </button>
          <button
            onClick={() => setModo("armazem")}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border-2 text-sm font-bold transition-all"
            style={{
              background: modo === "armazem" ? "#d97706" : "transparent",
              color: modo === "armazem" ? "white" : "#d97706",
              borderColor: "#d97706",
            }}
          >
            <Warehouse size={14} /> Somente em Armazém
          </button>
        </div>
        <div className="text-[11px]" style={{ color: "var(--text3)" }}>
          {modo === "periodo"
            ? "Mostra todas as NFs do fornecedor emitidas dentro do período informado (entregues, armazenadas, ocorrências)."
            : "Snapshot atual — apenas cargas que estão fisicamente no CD (chegaram e ainda não foram entregues). Ignora o filtro de data."}
        </div>
      </Card>

      {/* Filtros */}
      <Card className="flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[240px]">
          <label className="text-[10px] font-bold uppercase tracking-wider mb-1 block" style={{ color: "var(--text2)" }}>Fornecedor *</label>
          <select
            value={selectedCnpj}
            onChange={(e) => setSelectedCnpj(e.target.value)}
            className="w-full px-3 py-2 rounded-lg text-sm border"
            style={{ background: "var(--surface2)", borderColor: "var(--border)", color: "var(--text)" }}
          >
            <option value="">Selecione um fornecedor</option>
            {fornecedores.map((f) => (
              <option key={f.cnpj} value={f.cnpj}>{f.nome} ({f.totalNotas} NFs)</option>
            ))}
          </select>
        </div>
        <div style={{ opacity: modo === "armazem" ? 0.4 : 1 }}>
          <label className="text-[10px] font-bold uppercase tracking-wider mb-1 block" style={{ color: "var(--text2)" }}>De</label>
          <input type="date" value={inicio} onChange={(e) => setInicio(e.target.value)}
            disabled={modo === "armazem"}
            className="px-3 py-2 rounded-lg text-sm border disabled:cursor-not-allowed"
            style={{ background: "var(--surface2)", borderColor: "var(--border)", color: "var(--text)" }} />
        </div>
        <div style={{ opacity: modo === "armazem" ? 0.4 : 1 }}>
          <label className="text-[10px] font-bold uppercase tracking-wider mb-1 block" style={{ color: "var(--text2)" }}>Até</label>
          <input type="date" value={fim} onChange={(e) => setFim(e.target.value)}
            disabled={modo === "armazem"}
            className="px-3 py-2 rounded-lg text-sm border disabled:cursor-not-allowed"
            style={{ background: "var(--surface2)", borderColor: "var(--border)", color: "var(--text)" }} />
        </div>
        <Button onClick={carregar} loading={loading}>
          <RefreshCw size={14} /> Gerar Relatório
        </Button>
        {data && (
          <Button variant="ghost" onClick={imprimirRelatorio}>
            <Printer size={14} /> Imprimir
          </Button>
        )}
      </Card>

      {loading && <Loading />}

      {!loading && data && (
        <>
          {/* Header (impressão) */}
          <div className="hidden print:block text-center mb-4">
            <h1 className="text-2xl font-bold">Relatório por Fornecedor{data.modo === "armazem" ? " — Cargas em Armazém" : ""}</h1>
            <div className="text-sm">{data.fornecedor.nome}</div>
            <div className="text-xs">{data.modo === "armazem" ? `Situação atual do CD` : `${data.periodo.inicio} a ${data.periodo.fim}`}</div>
          </div>

          {/* KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-3">
            <KpiF label="Total de NFs" value={String(data.kpis.totalNotas)} color="#1a5cdb" />
            <KpiF label="Entregues" value={String(data.kpis.entregues)} color="#059669" />
            <KpiF label="Reentregas" value={String(data.kpis.reentregas)} color="#2563eb" />
            <KpiF label="Armazenadas" value={String(data.kpis.armazenadas)} color="#d97706" />
            <KpiF label="Ocorrências" value={String(data.kpis.ocorrencias)} color="#dc2626" />
            <KpiF label="Sem entrega" value={String(data.kpis.semEntrega)} color="#6b7280" />
          </div>

          {/* KPIs financeiros */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
            <KpiF label="Total Armazenagem" value={formatCurrency(data.kpis.valorTotalArmazenagem)} color="#d97706" icon={Warehouse} />
            <KpiF label="Armazenagem Pendente" value={formatCurrency(data.kpis.valorArmazenagemPendente)} color="#dc2626" />
            <KpiF label="Total Frete" value={formatCurrency(data.kpis.valorTotalFrete)} color="#059669" icon={DollarSign} />
            <KpiF label="Valor das Notas" value={formatCurrency(data.kpis.valorTotalNotas)} color="#2563eb" icon={Package} />
          </div>

          {/* Filtros da tabela */}
          <Card className="space-y-3 print:hidden">
            <div className="flex flex-wrap items-end gap-2">
              <div className="flex-1 min-w-[200px]">
                <label className="text-[10px] font-bold uppercase tracking-wider mb-1 block" style={{ color: "var(--text2)" }}>Buscar</label>
                <input value={filtroBusca} onChange={(e) => setFiltroBusca(e.target.value)}
                  placeholder="NF, cliente, cidade ou código"
                  className="w-full px-3 py-2 rounded-lg text-sm border"
                  style={{ background: "var(--surface2)", borderColor: "var(--border)", color: "var(--text)" }} />
              </div>
              <Button variant="ghost" onClick={exportarCSV}>
                <Download size={14} /> Exportar CSV
              </Button>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--text2)" }}>
                Filtrar por tipo · {filtrosTipo.size === 0 ? `Todos (${data.itens.length})` : `${itensFiltrados.length} de ${data.itens.length}`}
              </div>
              <div className="flex flex-wrap gap-2">
                {(["ENTREGUE","REENTREGA","ARMAZENADA","OCORRENCIA","SEM_ENTREGA"] as const).map((tipo) => {
                  const meta = TIPO_META[tipo];
                  const ativo = filtrosTipo.has(tipo);
                  const count = data.itens.filter((i) => i.tipo === tipo).length;
                  return (
                    <button
                      key={tipo}
                      onClick={() => toggleFiltro(tipo)}
                      className="text-xs font-bold px-3 py-1.5 rounded-lg border-2 transition-all flex items-center gap-1.5"
                      style={{
                        background: ativo ? meta.color : "transparent",
                        color: ativo ? "white" : meta.color,
                        borderColor: meta.color,
                        opacity: count === 0 ? 0.3 : 1,
                      }}
                      disabled={count === 0}
                    >
                      {meta.label} <span className="text-[10px] font-mono opacity-80">({count})</span>
                    </button>
                  );
                })}
                {filtrosTipo.size > 0 && (
                  <button onClick={() => setFiltrosTipo(new Set())}
                    className="text-xs font-bold px-3 py-1.5 rounded-lg hover:underline"
                    style={{ color: "var(--text3)" }}>
                    Limpar filtros
                  </button>
                )}
              </div>
            </div>
          </Card>

          {/* Tabela */}
          <Card className="p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs min-w-[1100px]">
                <thead>
                  <tr style={{ background: "var(--surface2)" }}>
                    {["Tipo","NF","Emissão","Cliente","Cidade","Chegada","Entrega","Dias","Paletes","Peso","R$ Armaz.","R$ Frete","Código"].map((h) => (
                      <th key={h} className="text-left px-3 py-2 text-[10px] uppercase tracking-widest font-bold" style={{ color: "var(--text2)" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {itensFiltrados.map((i) => {
                    const t = TIPO_META[i.tipo];
                    return (
                      <tr key={i.id} style={{ borderTop: "1px solid var(--border)" }}>
                        <td className="px-3 py-2">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded" style={{ background: t.bg, color: t.color }}>{t.label}</span>
                        </td>
                        <td className="px-3 py-2 font-mono font-bold" style={{ color: "var(--accent)" }}>{i.numero}{i.serie ? `/${i.serie}` : ""}</td>
                        <td className="px-3 py-2 font-mono">{formatDate(i.dataEmissao)}</td>
                        <td className="px-3 py-2 max-w-[180px] truncate" title={i.destinatario.razaoSocial}>{i.destinatario.razaoSocial}</td>
                        <td className="px-3 py-2 max-w-[120px] truncate" title={`${i.destinatario.cidade} ${i.destinatario.uf || ""}`}>{i.destinatario.cidade}{i.destinatario.uf ? ` - ${i.destinatario.uf}` : ""}</td>
                        <td className="px-3 py-2 font-mono">{i.entrega?.dataChegada ? formatDate(i.entrega.dataChegada) : "—"}</td>
                        <td className="px-3 py-2 font-mono" style={{ color: i.entrega?.dataEntrega ? "#059669" : "var(--text3)" }}>{i.entrega?.dataEntrega ? formatDate(i.entrega.dataEntrega) : "—"}</td>
                        <td className="px-3 py-2 font-mono text-center">{i.diasArmazenados != null ? i.diasArmazenados : "—"}</td>
                        <td className="px-3 py-2 font-mono text-center">{i.entrega?.quantidadePaletes || 0}</td>
                        <td className="px-3 py-2 font-mono">{formatWeight(i.pesoBruto)}</td>
                        <td className="px-3 py-2 font-mono" style={{ color: "#d97706" }}>{formatCurrency(i.entrega?.valorArmazenagem || 0)}</td>
                        <td className="px-3 py-2 font-mono" style={{ color: "#059669" }}>{formatCurrency(i.entrega?.valorFrete || 0)}</td>
                        <td className="px-3 py-2 font-mono text-[10px]" style={{ color: "var(--text3)" }}>{i.entrega?.codigo || "—"}</td>
                      </tr>
                    );
                  })}
                  {itensFiltrados.length === 0 && (
                    <tr>
                      <td colSpan={13} className="text-center py-8 text-sm" style={{ color: "var(--text3)" }}>Nenhum resultado com esses filtros</td>
                    </tr>
                  )}
                </tbody>
                <tfoot>
                  <tr style={{ background: "var(--surface2)", fontWeight: "bold" }}>
                    <td colSpan={9} className="px-3 py-2 text-right">Totais:</td>
                    <td className="px-3 py-2 font-mono">{formatWeight(itensFiltrados.reduce((s, i) => s + (i.pesoBruto || 0), 0))}</td>
                    <td className="px-3 py-2 font-mono" style={{ color: "#d97706" }}>{formatCurrency(itensFiltrados.reduce((s, i) => s + (i.entrega?.valorArmazenagem || 0), 0))}</td>
                    <td className="px-3 py-2 font-mono" style={{ color: "#059669" }}>{formatCurrency(itensFiltrados.reduce((s, i) => s + (i.entrega?.valorFrete || 0), 0))}</td>
                    <td className="px-3 py-2"></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </Card>
        </>
      )}

      {!loading && !data && (
        <Card className="text-center py-12 text-sm" style={{ color: "var(--text3)" }}>
          Selecione um fornecedor e clique em "Gerar Relatório"
        </Card>
      )}
    </div>
  );
}

function KpiF({ label, value, color, icon: Icon }: { label: string; value: string; color: string; icon?: any }) {
  return (
    <Card className="text-center p-3">
      {Icon && (
        <div className="w-8 h-8 rounded-lg flex items-center justify-center mx-auto mb-1" style={{ background: color + "15" }}>
          <Icon size={14} style={{ color }} />
        </div>
      )}
      <div className="text-sm sm:text-base font-head font-bold font-mono truncate" style={{ color }}>{value}</div>
      <div className="text-[9px] font-mono mt-0.5 uppercase truncate" style={{ color: "var(--text3)" }}>{label}</div>
    </Card>
  );
}
