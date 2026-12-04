"use client";
import { useMemo, useState } from "react";
import { Panel } from "@/components/dashboard/DashboardWidgets";
import { ThOrdenavel } from "@/components/ui/ThOrdenavel";
import { fmtBRL, fmtDias, fmtNum } from "./graficos";
import { Vazio } from "./SecaoVisaoGeral";
import { DetalheModal, type ConsultaDetalhe } from "./DetalheModal";
import { Dica } from "./Dica";
import { EXPLICA_MOTORISTA } from "./explicacoes";
import type { Intervalo } from "@/lib/estatisticas/periodo";

type Linha = {
  motoristaId: string; nome: string; tipo: string | null;
  viagens: number; entregas: number; diretas: number; complementares: number; peso: number;
  pctNoPrazo: number | null; atrasoMedioDias: number | null; ocorrencias: number; avarias: number;
  pctCanhoto: number | null; demoraCanhotoDias: number | null; ocupacaoPct: number | null;
  valorMotorista?: number; valorPrejuizo?: number;
};

const TIPO: Record<string, string> = { FROTA: "Frota", TERCEIRO: "Terceiro", DIARIA: "Diária" };
const pctTxt = (v: number | null) => (v === null ? "—" : `${fmtNum(v, 1)}%`);
const corPrazo = (v: number | null) => (v === null ? undefined : v >= 85 ? "#00d084" : v >= 70 ? "#f5a524" : "#ff4d4f");
const td = "px-4 py-2.5 text-xs tabular-nums whitespace-nowrap";

export function SecaoMotoristas({ dados }: { dados: { corteCanhoto: string; linhas: Linha[]; comValores: boolean; intervalo: Intervalo } }) {
  const [busca, setBusca] = useState("");
  const [consulta, setConsulta] = useState<ConsultaDetalhe | null>(null);
  const [ordem, setOrdem] = useState<{ col: string; dir: "asc" | "desc" } | null>(null);

  const onOrdenar = (col: string) =>
    setOrdem((o) => (o?.col !== col ? { col, dir: "desc" } : o.dir === "desc" ? { col, dir: "asc" } : null));

  const linhas = useMemo(() => {
    const termo = busca.trim().toUpperCase();
    const l = dados.linhas.filter((x) => !termo || x.nome.toUpperCase().includes(termo));
    if (!ordem) return l;
    const k = ordem.col as keyof Linha;
    return [...l].sort((a, b) => {
      const va = a[k] ?? -Infinity, vb = b[k] ?? -Infinity;
      const c = typeof va === "string" ? String(va).localeCompare(String(vb)) : (va as number) - (vb as number);
      return ordem.dir === "asc" ? c : -c;
    });
  }, [dados.linhas, busca, ordem]);

  const col = (c: string, label: string) => (
    <ThOrdenavel col={c} ordem={ordem} onOrdenar={onOrdenar}
      label={<>{label}{EXPLICA_MOTORISTA[c] && <Dica texto={EXPLICA_MOTORISTA[c]} />}</>} />
  );
  const corte = new Date(dados.corteCanhoto + "T12:00:00").toLocaleDateString("pt-BR");

  return (
    <Panel title={`Motoristas (${dados.linhas.length})`} subtitle="entregas concluídas no período">
      <div className="flex flex-wrap items-center gap-3 mb-3 text-[11px]" style={{ color: "var(--text3)" }}>
        <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar motorista..."
          className="px-3 py-1.5 rounded-lg text-xs border outline-none w-60"
          style={{ background: "var(--surface2)", borderColor: "var(--border)", color: "var(--text)" }} />
        <span>Passe o mouse no ⓘ de cada coluna para ver o que ela significa. Canhoto conta entregas desde {corte}.</span>
      </div>
      {linhas.length === 0 ? <Vazio /> : (
        <div className="overflow-x-auto -mx-5">
          <table className="w-full">
            <thead>
              <tr>
                {col("nome", "Motorista")}
                {col("viagens", "Viagens")}
                {col("entregas", "Entregas")}
                {col("peso", "Peso")}
                {col("pctNoPrazo", "No prazo")}
                {col("atrasoMedioDias", "Atraso méd.")}
                {col("ocorrencias", "Ocorr.")}
                {col("avarias", "Avarias")}
                {col("pctCanhoto", "Canhoto")}
                {col("ocupacaoPct", "Ocupação")}
                {dados.comValores && col("valorMotorista", "Valor motorista")}
                {dados.comValores && col("valorPrejuizo", "Prejuízo")}
              </tr>
            </thead>
            <tbody>
              {linhas.map((l) => (
                <tr key={l.motoristaId} style={{ borderTop: "1px solid var(--border)" }}>
                  <td className="px-4 py-2.5 text-xs">
                    <div className="font-semibold">{l.nome}</div>
                    {l.tipo && <div className="text-[10px]" style={{ color: "var(--text3)" }}>{TIPO[l.tipo] ?? l.tipo}</div>}
                  </td>
                  <td className={td}>{fmtNum(l.viagens)}</td>
                  <td className={td} title={`${l.diretas} diretas · ${l.complementares} como complementar`}>
                    {fmtNum(l.entregas)}
                    {l.complementares > 0 && <span style={{ color: "var(--text3)" }}> +{l.complementares}</span>}
                  </td>
                  <td className={td}>{fmtNum(l.peso / 1000, 1)} t</td>
                  <td className={`${td} font-bold`} style={{ color: corPrazo(l.pctNoPrazo) }}>{pctTxt(l.pctNoPrazo)}</td>
                  <td className={td}>{fmtDias(l.atrasoMedioDias)}</td>
                  <td className={td} style={{ color: l.ocorrencias ? "#f5a524" : "var(--text3)" }}>
                    {l.ocorrencias ? (
                      <button className="underline decoration-dotted underline-offset-2 font-bold hover:opacity-70" title="Ver as ocorrências"
                        onClick={() => setConsulta({
                          titulo: `Ocorrências — ${l.nome}`,
                          params: { tipo: "ocorrencias", motoristaId: l.motoristaId },
                        })}>
                        {fmtNum(l.ocorrencias)}
                      </button>
                    ) : fmtNum(l.ocorrencias)}
                  </td>
                  <td className={td} style={{ color: l.avarias ? "#ff4d4f" : "var(--text3)" }}>{fmtNum(l.avarias)}</td>
                  <td className={td} title={l.demoraCanhotoDias !== null ? `demora mediana: ${fmtDias(l.demoraCanhotoDias)}` : undefined}>
                    {pctTxt(l.pctCanhoto)}
                    {l.demoraCanhotoDias ? <span style={{ color: "var(--text3)" }}> · {fmtDias(l.demoraCanhotoDias)}</span> : null}
                  </td>
                  <td className={td}>{l.ocupacaoPct === null ? "—" : `${l.ocupacaoPct}%`}</td>
                  {dados.comValores && <td className={td}>{fmtBRL(l.valorMotorista)}</td>}
                  {dados.comValores && <td className={td} style={{ color: l.valorPrejuizo ? "#ff4d4f" : "var(--text3)" }}>{fmtBRL(l.valorPrejuizo)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <DetalheModal consulta={consulta} intervalo={dados.intervalo} onClose={() => setConsulta(null)} />
    </Panel>
  );
}
