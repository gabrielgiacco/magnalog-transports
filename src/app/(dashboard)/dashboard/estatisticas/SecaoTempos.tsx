"use client";
import { useState } from "react";
import { Panel } from "@/components/dashboard/DashboardWidgets";
import { EvolucaoMensal, fmtDias, fmtNum, Histograma } from "./graficos";
import { Vazio } from "./SecaoVisaoGeral";
import { Dica } from "./Dica";
import { DetalheModal, type ConsultaDetalhe } from "./DetalheModal";

type Dist = {
  n: number; mediana: number | null; p90: number | null; media: number | null;
  histograma: { dias: number; n: number }[]; meses: { mes: string; mediana: number | null; n: number }[];
};

type Tempo = {
  key: string; titulo: string; explica: string; dica: string[]; datas: [string, string];
  min: number; max: number; cor: string;
};

const CLIQUE = "Clique numa barra para ver quais entregas estão nela.";

const TEMPOS: Tempo[] = [
  {
    key: "nfAteChegada", titulo: "Emissão da NF → chegada no CD", datas: ["Emissão", "Chegada"],
    explica: "quanto a carga demora para chegar depois que o embarcador emite a NF", min: 0, max: 15, cor: "#8b5cf6",
    dica: [
      "Conta quantos dias se passam entre o dia em que o fornecedor emitiu a nota fiscal e o dia em que a carga chegou no nosso CD.",
      "Cada barra é um número de dias; a altura é quantas notas levaram esse tempo. Quanto mais as barras ficam à esquerda, mais rápido a carga chega. A última barra (15+) junta tudo que levou 15 dias ou mais.",
    ],
  },
  {
    key: "chegadaAteAgenda", titulo: "Chegada → agendamento", datas: ["Chegada", "Agendada"],
    explica: "quanto o destinatário demora para dar a data de entrega", min: 0, max: 15, cor: "#f5a524",
    dica: [
      "Dias entre a carga chegar no CD e a data marcada para entregar no cliente que recebe.",
      "Barras à direita = carga parada esperando data. A última barra (15+) junta tudo que levou 15 dias ou mais.",
    ],
  },
  {
    key: "armazem", titulo: "Chegada → entrega (armazém)", datas: ["Chegada", "Entrega"],
    explica: "quanto a carga fica no CD até ser entregue", min: 0, max: 20, cor: "#3b82f6",
    dica: [
      "Dias que a carga fica guardada no CD, do dia em que chegou até o dia em que foi entregue.",
      "A última barra (20+) junta tudo que ficou 20 dias ou mais.",
    ],
  },
  {
    key: "pontualidade", titulo: "Entrega × agendamento", datas: ["Agendada", "Entrega"],
    explica: "0 = no dia agendado; positivo = dias de atraso", min: -3, max: 5, cor: "#00d084",
    dica: [
      "Compara o dia em que entregamos com o dia que estava agendado.",
      "Barra 0 (verde) = entregue no dia certo. Negativos (azul) = antes do dia. 1 (amarelo) = um dia de atraso. 2 ou mais (vermelho) = atrasos maiores; a barra 5+ junta tudo com 5 dias ou mais. O ideal é quase tudo na barra 0.",
    ],
  },
];

const corPontualidade = (d: number) => (d < 0 ? "#3b82f6" : d === 0 ? "#00d084" : d === 1 ? "#f5a524" : "#ff4d4f");

function Resumo({ d }: { d: Dist }) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs mb-3" style={{ color: "var(--text3)" }}>
      <span>Mediana <b className="text-sm" style={{ color: "var(--text)" }}>{fmtDias(d.mediana)}</b></span>
      <span>9 em cada 10 até <b style={{ color: "var(--text)" }}>{fmtDias(d.p90)}</b></span>
      <span>Média {fmtDias(d.media)}</span>
      <span>{fmtNum(d.n)} casos</span>
      <Dica>
        <span className="block"><b>Mediana:</b> o caso do meio. Metade levou até esse tempo, metade levou mais. É o número &quot;normal&quot;.</span>
        <span className="block"><b>9 em cada 10 até:</b> 90% dos casos levaram até esse tempo; só 1 em cada 10 demorou mais.</span>
        <span className="block"><b>Média:</b> soma de todos os dias dividida pelo total. Poucos casos muito demorados puxam a média para cima, por isso ela costuma ser maior que a mediana.</span>
      </Dica>
    </div>
  );
}

export function SecaoTempos({ dados }: { dados: any }) {
  const [consulta, setConsulta] = useState<ConsultaDetalhe | null>(null);
  return (
    <div className="space-y-4">
      <div className="grid lg:grid-cols-2 gap-4">
        {TEMPOS.map((t) => {
          const d: Dist = dados[t.key];
          return (
            <Panel key={t.key} subtitle="dias"
              title={<>{t.titulo}<Dica>{t.dica.map((p) => <span key={p} className="block">{p}</span>)}<span className="block"><b>{CLIQUE}</b></span></Dica></>}>
              <p className="text-[11px] -mt-2 mb-2" style={{ color: "var(--text3)" }}>{t.explica}</p>
              {d.n ? (
                <>
                  <Resumo d={d} />
                  <Histograma dados={d.histograma} min={t.min} max={t.max} cor={t.cor}
                    corDe={t.key === "pontualidade" ? corPontualidade : undefined}
                    onBarra={(dias, rotulo) => setConsulta({
                      titulo: `${t.titulo} — ${rotulo} dia(s)`, datas: t.datas,
                      params: { tipo: "tempo", chave: t.key, dias: String(dias) },
                    })} />
                </>
              ) : <Vazio />}
            </Panel>
          );
        })}
      </div>
      <Panel subtitle="mediana em dias"
        title={<>Evolução mês a mês<Dica>
          <span className="block">Cada linha mostra, mês a mês, a mediana (o tempo &quot;normal&quot;) de um dos tempos acima.</span>
          <span className="block">Linha descendo = ficando mais rápido. Linha subindo = demorando mais.</span>
        </Dica></>}>
        <EvolucaoMensal series={TEMPOS.filter((t) => t.key !== "pontualidade").map((t) => ({
          nome: t.titulo, cor: t.cor, meses: dados[t.key].meses,
        }))} />
      </Panel>
      <DetalheModal consulta={consulta} intervalo={dados.intervalo} onClose={() => setConsulta(null)} />
    </div>
  );
}
