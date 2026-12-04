"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Modal } from "@/components/ui";
import type { Intervalo } from "@/lib/estatisticas/periodo";
import { fmtNum } from "./graficos";
import { rotuloMotivoAtraso } from "@/lib/motivo-atraso";

/** O que abrir: titulo, filtros do detalhe e, no tempo, o nome das duas datas. */
export type ConsultaDetalhe = { titulo: string; params: Record<string, string>; datas?: [string, string] };

// Dia em UTC: mesma regra das contas (data lancada fica a meia-noite UTC)
const dia = (v: string | null) => (v ? new Date(v).toLocaleDateString("pt-BR", { timeZone: "UTC" }) : "—");
const th = "px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider whitespace-nowrap";
const td = "px-3 py-2 text-xs align-top";

function Entrega({ l }: { l: any }) {
  return (
    <>
      <td className={td}>
        <Link href={`/entregas/${l.entregaId}`} target="_blank" className="font-semibold hover:underline" style={{ color: "var(--accent)" }}>
          {l.codigo}
        </Link>
      </td>
      <td className={td}>
        <div>{l.razaoSocial}</div>
        <div className="text-[10px]" style={{ color: "var(--text3)" }}>{l.cidade}{l.uf ? `/${l.uf}` : ""}</div>
      </td>
    </>
  );
}

/** O que ficou registrado na entrega atrasada e pode explicar o atraso. */
function Registrado({ l }: { l: any }) {
  if (l.situacao === "SEM_AGENDA") return <span style={{ color: "var(--text3)" }}>cliente recebe sem agendamento</span>;
  const itens = [
    ["Motivo", rotuloMotivoAtraso(l.motivoAtraso, l.motivoAtrasoTexto)],
    l.ocorrencias && ["Ocorrência", l.ocorrencias],
    l.diaria && ["Diária", l.diaria],
    l.observacoes && ["Obs.", l.observacoes],
  ].filter(Boolean) as [string, string][];
  return (
    <>
      {itens.map(([k, v]) => (
        <div key={k}><b style={{ color: "var(--text2)" }}>{k}:</b> <span className="whitespace-pre-line">{v}</span></div>
      ))}
    </>
  );
}

export function DetalheModal({ consulta, intervalo, onClose }: {
  consulta: ConsultaDetalhe | null; intervalo: Intervalo; onClose: () => void;
}) {
  const [dados, setDados] = useState<any>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!consulta) return;
    let vivo = true;
    setDados(null);
    setErro(null);
    const qs = new URLSearchParams({ ...consulta.params, inicio: intervalo.inicio, fim: intervalo.fim });
    fetch(`/api/estatisticas/detalhe?${qs}`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Erro ao carregar");
        if (vivo) setDados(d);
      })
      .catch((e) => vivo && setErro(e.message));
    return () => { vivo = false; };
  }, [consulta, intervalo]);

  const linhas: any[] = dados?.linhas ?? [];
  return (
    <Modal open={!!consulta} onClose={onClose} title={consulta?.titulo ?? ""} size="xl">
      {erro ? <p className="text-sm text-red-400">{erro}</p>
        : !dados ? <p className="text-sm" style={{ color: "var(--text3)" }}>Carregando...</p>
        : linhas.length === 0 ? <p className="text-sm" style={{ color: "var(--text3)" }}>Nenhum caso.</p>
        : (
          <>
            <p className="text-[11px] mb-3" style={{ color: "var(--text3)" }}>
              {fmtNum(linhas.length)} caso(s){dados.mais ? " — mostrando os 300 maiores" : ""}. Clique no código para abrir a entrega.
            </p>
            <div className="overflow-x-auto -mx-4 sm:-mx-6">
              <table className="w-full">
                <thead style={{ color: "var(--text3)" }}>
                  {dados.tipo === "ocorrencias" ? (
                    <tr><th className={th}>Data</th><th className={th}>Entrega</th><th className={th}>Destinatário</th><th className={th}>Ocorrência</th></tr>
                  ) : (
                    <tr>
                      <th className={th}>Entrega</th><th className={th}>Destinatário</th>
                      {dados.porNf && <th className={th}>NF / Embarcador</th>}
                      {dados.tipo === "atrasadas" && <th className={th}>Motorista</th>}
                      <th className={th}>{consulta?.datas?.[0] ?? "De"}</th><th className={th}>{consulta?.datas?.[1] ?? "Até"}</th>
                      <th className={th}>Dias</th>
                      {dados.tipo === "atrasadas" && <th className={th}>O que foi registrado</th>}
                    </tr>
                  )}
                </thead>
                <tbody>
                  {linhas.map((l, k) => (
                    <tr key={l.id ?? k} style={{ borderTop: "1px solid var(--border)" }}>
                      {dados.tipo === "ocorrencias" ? (
                        <>
                          <td className={`${td} whitespace-nowrap`}>{new Date(l.em).toLocaleDateString("pt-BR")}</td>
                          <Entrega l={l} />
                          <td className={td}>
                            <div className="font-semibold">
                              {l.tipo}{" "}
                              <span className="text-[10px] font-normal" style={{ color: l.resolvida ? "#00d084" : "#f5a524" }}>
                                {l.resolvida ? "resolvida" : "aberta"}
                              </span>
                            </div>
                            <div style={{ color: "var(--text2)" }}>{l.descricao}</div>
                            {l.resolucao && <div className="text-[10px]" style={{ color: "var(--text3)" }}>↳ {l.resolucao}</div>}
                          </td>
                        </>
                      ) : (
                        <>
                          <Entrega l={l} />
                          {dados.porNf && (
                            <td className={td}>
                              <div>NF {l.nf}</div>
                              <div className="text-[10px]" style={{ color: "var(--text3)" }}>{l.embarcador}</div>
                            </td>
                          )}
                          {dados.tipo === "atrasadas" && <td className={td}>{l.motorista ?? "—"}</td>}
                          <td className={`${td} whitespace-nowrap`}>{dia(l.de)}</td>
                          <td className={`${td} whitespace-nowrap`}>{dia(l.ate)}</td>
                          <td className={`${td} font-bold tabular-nums whitespace-nowrap`}>
                            {l.situacao === "SEM_AGENDA" ? <span className="font-normal" style={{ color: "var(--text3)" }}>sem agendamento</span>
                              : l.situacao === "ATRASADA" ? <span style={{ color: "#ff4d4f" }}>+{l.dias} atrasada</span> : l.dias}
                          </td>
                          {dados.tipo === "atrasadas" && <td className={`${td} min-w-[220px]`}><Registrado l={l} /></td>}
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
    </Modal>
  );
}
