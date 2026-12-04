"use client";
import { useEffect, useState } from "react";
import { CORTE_CANHOTO_PADRAO, intervaloDoPreset, type Intervalo, type Preset } from "@/lib/estatisticas/periodo";
import { FiltroPeriodo } from "./FiltroPeriodo";
import { SecaoVisaoGeral } from "./SecaoVisaoGeral";
import { SecaoTempos } from "./SecaoTempos";
import { SecaoMotoristas } from "./SecaoMotoristas";

// Aba Estatisticas do Dashboard: um periodo, varias secoes. Cada secao busca
// so o que mostra em /api/estatisticas/<secao>.

const SECOES = [
  { key: "visao-geral", label: "Visão geral" },
  { key: "tempos", label: "Tempos" },
  { key: "motoristas", label: "Motoristas" },
] as const;
type Secao = (typeof SECOES)[number]["key"];
const USA_CORTE: Secao[] = ["motoristas"];

export function EstatisticasTab() {
  const [secao, setSecao] = useState<Secao>("visao-geral");
  const [preset, setPreset] = useState<Preset>("30d");
  const [intervalo, setIntervalo] = useState<Intervalo>(() => intervaloDoPreset("30d"));
  const [corte, setCorte] = useState(CORTE_CANHOTO_PADRAO);
  // Guarda de qual secao sao os dados: ao trocar, nao renderiza a secao nova com os dados da anterior
  const [dados, setDados] = useState<{ secao: Secao; d: any } | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    let vivo = true;
    setCarregando(true);
    setErro(null);
    const qs = new URLSearchParams({ inicio: intervalo.inicio, fim: intervalo.fim, corteCanhoto: corte });
    fetch(`/api/estatisticas/${secao}?${qs}`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Erro ao carregar");
        if (vivo) setDados({ secao, d });
      })
      .catch((e) => vivo && setErro(e.message))
      .finally(() => vivo && setCarregando(false));
    return () => { vivo = false; };
  }, [secao, intervalo, corte]);

  const escolherPreset = (p: Preset) => {
    setPreset(p);
    if (p !== "personalizado") setIntervalo(intervaloDoPreset(p));
  };

  return (
    <main className="max-w-[1320px] mx-auto px-4 sm:px-6 py-5 sm:py-6 pb-11 space-y-4 animate-fadeIn">
      <div className="flex flex-wrap gap-1.5">
        {SECOES.map((s) => (
          <button key={s.key} onClick={() => setSecao(s.key)}
            className="px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors"
            style={secao === s.key
              ? { background: "var(--accent)", color: "#fff" }
              : { background: "var(--surface2)", color: "var(--text2)" }}>
            {s.label}
          </button>
        ))}
      </div>
      <FiltroPeriodo preset={preset} intervalo={intervalo} corteCanhoto={corte} mostrarCorte={USA_CORTE.includes(secao)}
        onPreset={escolherPreset} onIntervalo={setIntervalo} onCorte={setCorte} />

      {erro ? (
        <div className="py-16 text-center text-sm text-red-400">{erro}</div>
      ) : carregando || dados?.secao !== secao ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-24 rounded-[13px] animate-pulse" style={{ background: "var(--surface)" }} />)}
        </div>
      ) : (
        <>
          {secao === "visao-geral" && <SecaoVisaoGeral dados={dados.d} />}
          {secao === "tempos" && <SecaoTempos dados={dados.d} />}
          {secao === "motoristas" && <SecaoMotoristas dados={dados.d} />}
        </>
      )}
      <p className="text-[11px]" style={{ color: "var(--text3)" }}>
        Tempos em dias: a data de entrega lançada pela equipe não tem hora. A chegada é a data de importação do XML.
        Entregas de reentrega arquivadas ficam de fora.
      </p>
    </main>
  );
}
