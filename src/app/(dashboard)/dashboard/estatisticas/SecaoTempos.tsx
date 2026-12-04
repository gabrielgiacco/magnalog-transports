"use client";
import { Panel } from "@/components/dashboard/DashboardWidgets";
import { EvolucaoMensal, fmtDias, fmtNum, Histograma } from "./graficos";
import { Vazio } from "./SecaoVisaoGeral";

type Dist = {
  n: number; mediana: number | null; p90: number | null; media: number | null;
  histograma: { dias: number; n: number }[]; meses: { mes: string; mediana: number | null; n: number }[];
};

const TEMPOS: { key: string; titulo: string; explica: string; min: number; max: number; cor: string }[] = [
  { key: "nfAteChegada", titulo: "Emissão da NF → chegada no CD", explica: "quanto a carga demora para chegar depois que o embarcador emite a NF", min: 0, max: 15, cor: "#8b5cf6" },
  { key: "chegadaAteAgenda", titulo: "Chegada → agendamento", explica: "quanto o destinatário demora para dar a data de entrega", min: 0, max: 15, cor: "#f5a524" },
  { key: "armazem", titulo: "Chegada → entrega (armazém)", explica: "quanto a carga fica no CD até ser entregue", min: 0, max: 20, cor: "#3b82f6" },
  { key: "pontualidade", titulo: "Entrega × agendamento", explica: "0 = no dia agendado; positivo = dias de atraso", min: -3, max: 5, cor: "#00d084" },
];

const corPontualidade = (d: number) => (d < 0 ? "#3b82f6" : d === 0 ? "#00d084" : d === 1 ? "#f5a524" : "#ff4d4f");

function Resumo({ d }: { d: Dist }) {
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs mb-3" style={{ color: "var(--text3)" }}>
      <span>Mediana <b className="text-sm" style={{ color: "var(--text)" }}>{fmtDias(d.mediana)}</b></span>
      <span>9 em cada 10 até <b style={{ color: "var(--text)" }}>{fmtDias(d.p90)}</b></span>
      <span>Média {fmtDias(d.media)}</span>
      <span>{fmtNum(d.n)} casos</span>
    </div>
  );
}

export function SecaoTempos({ dados }: { dados: any }) {
  return (
    <div className="space-y-4">
      <div className="grid lg:grid-cols-2 gap-4">
        {TEMPOS.map((t) => {
          const d: Dist = dados[t.key];
          return (
            <Panel key={t.key} title={t.titulo} subtitle="dias">
              <p className="text-[11px] -mt-2 mb-2" style={{ color: "var(--text3)" }}>{t.explica}</p>
              {d.n ? (
                <>
                  <Resumo d={d} />
                  <Histograma dados={d.histograma} min={t.min} max={t.max} cor={t.cor}
                    corDe={t.key === "pontualidade" ? corPontualidade : undefined} />
                </>
              ) : <Vazio />}
            </Panel>
          );
        })}
      </div>
      <Panel title="Evolução mês a mês" subtitle="mediana em dias">
        <EvolucaoMensal series={TEMPOS.filter((t) => t.key !== "pontualidade").map((t) => ({
          nome: t.titulo, cor: t.cor, meses: dados[t.key].meses,
        }))} />
      </Panel>
    </div>
  );
}
