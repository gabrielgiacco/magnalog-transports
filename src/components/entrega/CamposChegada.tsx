"use client";
import { useEffect, useId, useRef, useState } from "react";
import { Input } from "@/components/ui";

// Quem deixou a carga na Magnalog. Gravado por NF; usado na importacao do XML
// e no card Recebimento da entrega. A Declaracao de Recebimento puxa daqui.
export type DadosChegada = {
  transportadoraChegada: string;
  motoristaChegada: string;
  motoristaCpfChegada: string;
  placaChegada: string;
  conferenteChegada: string; // quem conferiu a carga (texto livre)
};

export const CHEGADA_VAZIA: DadosChegada = {
  transportadoraChegada: "",
  motoristaChegada: "",
  motoristaCpfChegada: "",
  placaChegada: "",
  conferenteChegada: "",
};

// Sugestao de motorista: so os dados do caminhao, sem o conferente
type SugestaoCaminhao = Omit<DadosChegada, "conferenteChegada">;

function maskCPF(v: string) {
  const d = (v || "").replace(/\D/g, "").slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

export function CamposChegada({ value, onChange }: { value: DadosChegada; onChange: (v: DadosChegada) => void }) {
  const set = (campo: keyof DadosChegada, v: string) => onChange({ ...value, [campo]: v });

  // Autocompletar: ao digitar o motorista, sugere quem ja trouxe carga antes;
  // escolher um preenche os quatro campos
  const [sugestoes, setSugestoes] = useState<SugestaoCaminhao[]>([]);
  const [listaAberta, setListaAberta] = useState(false);
  const digitando = useRef(false);
  const termo = value.motoristaChegada.trim();
  useEffect(() => {
    if (!digitando.current || termo.length < 2) { setSugestoes([]); return; }
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/notas/chegada?q=${encodeURIComponent(termo)}`);
        const data = await res.json();
        setSugestoes(data.sugestoes || []);
      } catch { setSugestoes([]); }
    }, 300);
    return () => clearTimeout(t);
  }, [termo]);

  // Transportadoras ja usadas (acordos, deposito, avarias, NFs), uma por
  // empresa, para nao criar mais uma grafia de "PORTO"
  const [transportadoras, setTransportadoras] = useState<string[]>([]);
  const idListaTransp = useId();
  useEffect(() => {
    fetch("/api/deposito/transportadoras")
      .then((r) => r.json())
      .then((data) => setTransportadoras(data.transportadoras || []))
      .catch(() => {});
  }, []);

  // Conferentes: usuarios com perfil CONFERENTE + nomes ja digitados
  const [conferentes, setConferentes] = useState<string[]>([]);
  const idListaConf = useId();
  useEffect(() => {
    fetch("/api/notas/chegada/conferentes")
      .then((r) => r.json())
      .then((data) => setConferentes(data.conferentes || []))
      .catch(() => {});
  }, []);

  // Escolher um motorista preenche os dados do caminhao e mantem o conferente
  function escolher(s: SugestaoCaminhao) {
    digitando.current = false;
    onChange({ ...value, ...s, motoristaCpfChegada: maskCPF(s.motoristaCpfChegada) });
    setListaAberta(false);
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <Input label="Transportadora" value={value.transportadoraChegada} list={idListaTransp}
        onChange={(e) => set("transportadoraChegada", e.target.value)}
        placeholder="Ex: PORTO LOG E TRANSP LTDA" />
      <datalist id={idListaTransp}>
        {transportadoras.map((t) => <option key={t} value={t} />)}
      </datalist>
      <div className="relative">
        <Input label="Motorista" value={value.motoristaChegada} autoComplete="off"
          onChange={(e) => { digitando.current = true; setListaAberta(true); set("motoristaChegada", e.target.value); }}
          onBlur={() => setListaAberta(false)}
          onKeyDown={(e) => { if (e.key === "Escape") setListaAberta(false); }}
          placeholder="Digite para buscar quem já veio" />
        {listaAberta && sugestoes.length > 0 && (
          <div className="absolute left-0 right-0 top-full mt-1 z-50 rounded-lg overflow-hidden shadow-lg max-h-64 overflow-y-auto"
            style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
            {sugestoes.map((s, i) => (
              <button key={i} type="button"
                onMouseDown={(e) => { e.preventDefault(); escolher(s); }}
                className="w-full text-left px-3 py-2 hover:bg-[var(--surface2)] transition-colors"
                style={{ borderBottom: i < sugestoes.length - 1 ? "1px solid var(--border)" : undefined }}>
                <div className="text-sm font-semibold" style={{ color: "var(--text)" }}>{s.motoristaChegada || "(sem nome)"}</div>
                <div className="text-[10px] font-mono" style={{ color: "var(--text3)" }}>
                  {[s.placaChegada, s.transportadoraChegada, s.motoristaCpfChegada].filter(Boolean).join(" · ") || "—"}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
      <Input label="CPF" value={value.motoristaCpfChegada} maxLength={14} inputMode="numeric"
        onChange={(e) => set("motoristaCpfChegada", maskCPF(e.target.value))}
        placeholder="000.000.000-00" />
      <Input label="Placa(s)" value={value.placaChegada}
        onChange={(e) => set("placaChegada", e.target.value.toUpperCase())}
        placeholder="ABC1D23 / XYZ2E34" />
      <div className="sm:col-span-2">
        <Input label="Conferente (quem conferiu a carga)" value={value.conferenteChegada} list={idListaConf}
          onChange={(e) => set("conferenteChegada", e.target.value)}
          placeholder="Nome de quem conferiu" />
        <datalist id={idListaConf}>
          {conferentes.map((c) => <option key={c} value={c} />)}
        </datalist>
      </div>
    </div>
  );
}
