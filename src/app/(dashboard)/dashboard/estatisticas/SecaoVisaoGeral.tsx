"use client";
import { useState } from "react";
import { KpiTile, Panel } from "@/components/dashboard/DashboardWidgets";
import { fmtBRL, fmtDias, fmtNum, SerieSemanal } from "./graficos";
import { Dica } from "./Dica";
import { DetalheModal, type ConsultaDetalhe } from "./DetalheModal";
import { MotivosAtraso } from "./MotivosAtraso";
import { EXPLICA_GERAL as X } from "./explicacoes";

/** "+12% vs período anterior". `melhorSobe` diz se subir e bom. */
function comparacao(v: number | null | undefined, melhorSobe = true) {
  if (v === null || v === undefined) return "sem base no período anterior";
  const seta = v > 0 ? "▲" : v < 0 ? "▼" : "=";
  const bom = v === 0 ? "" : (v > 0) === melhorSobe ? " (melhor)" : " (pior)";
  return `${seta} ${fmtNum(Math.abs(v), 1)}% vs período anterior${bom}`;
}

export function SecaoVisaoGeral({ dados }: { dados: any }) {
  const a = dados.atual;
  const v = dados.variacao;
  const [consulta, setConsulta] = useState<ConsultaDetalhe | null>(null);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiTile label="Entregas concluídas" value={fmtNum(a.concluidas)} hint={comparacao(v.concluidas)} tone="accent" icon={<Dica texto={X.concluidas} />} />
        <KpiTile label="No prazo" value={a.pctNoPrazo === null ? "—" : `${fmtNum(a.pctNoPrazo, 1)}%`}
          hint={`${fmtNum(a.noPrazo)} de ${fmtNum(a.comAgenda)} com agendamento`} tone="cyan" icon={<Dica texto={X.noPrazo} />} />
        <KpiTile label="Atraso médio" value={fmtDias(a.atrasoMedioDias)} hint={`${fmtNum(a.atrasadas)} entregas atrasadas`}
          tone={a.atrasadas ? "warning" : "neutral"} icon={<Dica texto={X.atrasoMedio} />} />
        <KpiTile label="Tempo no armazém" value={fmtDias(a.armazemMedianaDias)} hint="mediana da chegada até a entrega" icon={<Dica texto={X.armazem} />} />
        <KpiTile label="NFs recebidas" value={fmtNum(a.nfsRecebidas)} hint={comparacao(v.nfsRecebidas)} icon={<Dica texto={X.nfs} />} />
        <KpiTile label="Entregas recebidas" value={fmtNum(a.entregasRecebidas)} hint={comparacao(v.entregasRecebidas)} icon={<Dica texto={X.entregasRecebidas} />} />
        <KpiTile label="Ocorrências" value={fmtNum(a.ocorrencias)} hint={comparacao(v.ocorrencias, false)}
          tone={a.ocorrencias ? "warning" : "neutral"} icon={<Dica texto={X.ocorrencias} />} />
        <KpiTile label="Avarias" value={fmtNum(a.avarias)}
          hint={a.valorPrejuizo !== undefined ? `prejuízo ${fmtBRL(a.valorPrejuizo)}` : comparacao(v.avarias, false)}
          tone={a.avarias ? "danger" : "neutral"} icon={<Dica texto={X.avarias} />} />
      </div>
      {a.valorFrete !== undefined && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <KpiTile label="Frete das concluídas" value={fmtBRL(a.valorFrete)} hint={comparacao(v.valorFrete)} icon={<Dica texto={X.frete} />} />
          <KpiTile label="Peso entregue" value={`${fmtNum(a.peso / 1000, 1)} t`} hint={comparacao(v.peso)} icon={<Dica texto={X.peso} />} />
        </div>
      )}
      <Panel title={<>Entregas concluídas por semana<Dica texto={X.semanas} /></>} subtitle="no prazo × atrasadas">
        {dados.semanas.length ? (
          <SerieSemanal dados={dados.semanas} onSemana={(semana, rotulo) => setConsulta({
            titulo: `Semana de ${rotulo} — atrasadas e sem agendamento`, datas: ["Agendada", "Entregue"],
            params: { tipo: "atrasadas", semana },
          })} />
        ) : <Vazio />}
      </Panel>
      <Panel title={<>Por que atrasou<Dica texto={X.motivos} /></>} subtitle="entregas atrasadas por motivo">
        {dados.motivosAtraso.length ? (
          <MotivosAtraso dados={dados.motivosAtraso} onMotivo={(motivo, rotulo) => setConsulta({
            titulo: `Atrasadas — ${rotulo}`, datas: ["Agendada", "Entregue"],
            params: { tipo: "atrasadas", motivo },
          })} />
        ) : <Vazio texto="Nenhuma entrega atrasada no período." />}
      </Panel>
      <DetalheModal consulta={consulta} intervalo={dados.intervalo} onClose={() => setConsulta(null)} />
    </div>
  );
}

export const Vazio = ({ texto = "Sem dados no período." }: { texto?: string }) => (
  <div className="py-10 text-center text-sm" style={{ color: "var(--text3)" }}>{texto}</div>
);
