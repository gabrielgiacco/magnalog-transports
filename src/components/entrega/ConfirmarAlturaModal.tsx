"use client";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Camera, Ruler } from "lucide-react";
import { Button, Modal } from "@/components/ui";
import { enviarAnexo } from "@/lib/anexo-upload";

export type ProdutoAltura = {
  codigo: string;
  descricao: string;
  fornecedorCnpj: string;
  limiteAlturaCm: number | null;
  norma: { lastro: number; altura: number } | null;
};

const PALETE_VAZIO_CM = 15; // so para a conta de conferencia na tela; o calculo oficial usa a configuracao

const campo = "w-full px-3 py-3 rounded-xl text-lg font-semibold border text-center";
const estilo = { background: "var(--surface2)", borderColor: "var(--border)", color: "var(--text)" };

/**
 * Conferente monta o palete ate a faixa de altura do cliente e confirma o que
 * coube, com foto. Vira a norma confirmada do SKU para este CNPJ.
 */
export function ConfirmarAlturaModal({ entregaId, produto, onClose, onSalvo }: {
  entregaId: string; produto: ProdutoAltura | null; onClose: () => void; onSalvo: () => void;
}) {
  const [camadas, setCamadas] = useState("");
  const [lastro, setLastro] = useState("");
  const [alturaCaixa, setAlturaCaixa] = useState("");
  const [foto, setFoto] = useState<File | null>(null);
  const [previa, setPrevia] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    setCamadas("");
    setLastro(produto?.norma?.lastro ? String(produto.norma.lastro) : "");
    setAlturaCaixa("");
    setFoto(null);
  }, [produto]);

  useEffect(() => {
    if (!foto) { setPrevia(null); return; }
    const url = URL.createObjectURL(foto);
    setPrevia(url);
    return () => URL.revokeObjectURL(url);
  }, [foto]);

  if (!produto) return null;

  const l = Number(lastro) || 0;
  const c = Number(camadas) || 0;
  const h = Number(alturaCaixa.replace(",", ".")) || 0;
  const alturaMontada = h && c ? PALETE_VAZIO_CM + h * c : 0;
  const passou = !!produto.limiteAlturaCm && alturaMontada > produto.limiteAlturaCm;

  const salvar = async () => {
    if (!l || !c) return toast.error("Informe lastro e camadas");
    if (!foto) return toast.error("Tire a foto do palete montado");
    setSalvando(true);
    try {
      const anexo = await enviarAnexo(`/api/entregas/${entregaId}/anexos`, foto, "PALETE_ALTURA",
        `Palete ${produto.codigo}: ${l} × ${c} = ${l * c} cx (limite ${produto.limiteAlturaCm ?? "?"} cm)`);
      const r = await fetch("/api/normas-paletizacao/confirmar-altura", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entregaId, fornecedorCnpj: produto.fornecedorCnpj, codigo: produto.codigo, descricao: produto.descricao,
          lastro: l, camadas: c, alturaCaixaCm: h || null, fotoAnexoId: anexo.id,
        }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      toast.success(`Norma confirmada: ${l} × ${c} = ${l * c}`);
      onSalvo();
      onClose();
    } catch (e: any) {
      toast.error(e.message || "Erro ao confirmar");
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Modal open={!!produto} onClose={onClose} title="Confirmar altura do palete" size="md">
      <div className="space-y-4">
        <div>
          <div className="font-mono text-xs text-orange-400">{produto.codigo}</div>
          <div className="text-sm font-semibold">{produto.descricao}</div>
        </div>
        <div className="rounded-xl p-3 text-sm flex gap-2 items-start bg-amber-500/10 text-amber-300">
          <Ruler size={18} className="shrink-0 mt-0.5" />
          <span>Monte o palete até a faixa de <b>{produto.limiteAlturaCm ?? "?"} cm</b> e informe o que coube.</span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="text-xs flex flex-col gap-1" style={{ color: "var(--text3)" }}>
            Camadas que couberam
            <input inputMode="numeric" className={campo} style={estilo} value={camadas} onChange={(e) => setCamadas(e.target.value.replace(/\D/g, ""))} />
          </label>
          <label className="text-xs flex flex-col gap-1" style={{ color: "var(--text3)" }}>
            Lastro (caixas por camada)
            <input inputMode="numeric" className={campo} style={estilo} value={lastro} onChange={(e) => setLastro(e.target.value.replace(/\D/g, ""))} />
          </label>
        </div>
        <div className="text-center text-sm">
          Total por palete: <b className="text-emerald-400 text-lg">{l && c ? `${l} × ${c} = ${l * c}` : "—"}</b>
        </div>

        <label className="text-xs flex flex-col gap-1" style={{ color: "var(--text3)" }}>
          Altura de uma caixa em pé no palete, em cm (opcional, medida com trena)
          <input inputMode="decimal" className={campo} style={estilo} value={alturaCaixa} onChange={(e) => setAlturaCaixa(e.target.value.replace(/[^\d,.]/g, ""))} />
        </label>
        {alturaMontada > 0 && (
          <div className={`text-xs text-center ${passou ? "text-red-400 font-semibold" : ""}`} style={passou ? undefined : { color: "var(--text3)" }}>
            Conta: {PALETE_VAZIO_CM} cm do palete + {c} × {h} cm = {Math.round(alturaMontada)} cm
            {passou && ` — passa do limite de ${produto.limiteAlturaCm} cm, confira`}
          </div>
        )}

        <label className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-4 cursor-pointer" style={{ borderColor: foto ? "rgb(16 185 129)" : "var(--border)" }}>
          {previa
            ? <img src={previa} alt="Palete montado" className="max-h-48 rounded-lg" />
            : <Camera size={28} className="text-orange-400" />}
          <span className="text-sm font-semibold">{foto ? "Trocar foto" : "Foto do palete montado (obrigatória)"}</span>
          <span className="text-[11px]" style={{ color: "var(--text3)" }}>De preferência mostrando a faixa de altura na parede</span>
          <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => setFoto(e.target.files?.[0] || null)} />
        </label>

        <Button className="w-full" size="lg" loading={salvando} disabled={!l || !c || !foto} onClick={salvar}>Confirmar norma</Button>
      </div>
    </Modal>
  );
}
