"use client";
import { useState } from "react";
import toast from "react-hot-toast";
import { Camera } from "lucide-react";
import { Button } from "@/components/ui";
import { enviarAnexo } from "@/lib/anexo-upload";
import { CartaoPalete, type SalvarItem } from "./CartaoPalete";
import { chamar, type Conferencia, type ItemConf } from "./tipos";

/**
 * Conferencia por palete: o conferente ve o esperado de cada produto e
 * confirma com um toque, ou informa o que deu diferente. No fim, a foto do
 * caminhao carregado (opcional) e a finalizacao, que abre avaria se divergir.
 */
export function ModoPalete({ conf, base, onTrocarItem, onFinalizado }: {
  conf: Conferencia;
  base: string;
  onTrocarItem: (i: ItemConf) => void;
  onFinalizado: (avaria: { id: string; codigo?: string } | null) => void;
}) {
  const [salvando, setSalvando] = useState<string | null>(null);
  const [foto, setFoto] = useState<File | null>(null);
  const [finalizando, setFinalizando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);

  const itens = conf.itens.filter((i) => !i.foraDaCarga);
  const feitos = itens.filter((i) => i.conferido).length;
  const faltam = itens.length - feitos;

  // Agrupa por entrega (cliente), na ordem que veio
  const grupos: { entregaId: string; itens: ItemConf[] }[] = [];
  for (const i of itens) {
    const id = i.entregaId || "-";
    const g = grupos.find((x) => x.entregaId === id);
    if (g) g.itens.push(i);
    else grupos.push({ entregaId: id, itens: [i] });
  }

  async function salvar(item: ItemConf, d: SalvarItem) {
    setSalvando(item.id);
    try {
      const j = await chamar(base, "PATCH", { itemId: item.id, ...d });
      onTrocarItem(j.item ?? j);
    } catch (e: any) {
      toast.error(e.message || "Erro ao salvar");
    } finally {
      setSalvando(null);
    }
  }

  async function finalizar() {
    setFinalizando(true);
    try {
      let fotoAnexoId: string | null = null;
      if (foto && conf.primeiraEntregaId) {
        const anexo = await enviarAnexo(`/api/entregas/${conf.primeiraEntregaId}/anexos`, foto, "FOTO",
          `Caminhão carregado — conferência da rota ${conf.rota.codigo}`);
        fotoAnexoId = anexo.id;
      }
      const j = await chamar(`${base}/finalizar`, "POST", { fotoAnexoId });
      onFinalizado(j.avaria ?? null);
    } catch (e: any) {
      toast.error(e.message || "Erro ao finalizar");
      setFinalizando(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="sticky top-0 z-20 -mx-4 px-4 py-2 md:mx-0 md:px-0 space-y-1" style={{ background: "var(--bg, var(--surface))" }}>
        <div className="flex justify-between text-sm font-semibold" style={{ color: "var(--text)" }}>
          <span>{feitos} de {itens.length} produtos conferidos</span>
          <span style={{ color: "var(--text3)" }}>por palete</span>
        </div>
        <div className="h-2 rounded-full overflow-hidden" style={{ background: "var(--surface2)" }}>
          <div className="h-2 rounded-full transition-all" style={{ width: `${itens.length ? (feitos / itens.length) * 100 : 0}%`, background: "#10b981" }} />
        </div>
      </div>

      {grupos.map((g) => (
        <section key={g.entregaId} className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--text3)" }}>
            {conf.entregas[g.entregaId] || "Entrega"}
          </h3>
          {g.itens.map((i) => (
            <CartaoPalete key={i.id} item={i} salvando={salvando === i.id} onSalvar={(d) => salvar(i, d)} />
          ))}
        </section>
      ))}

      <div className="sticky bottom-0 -mx-4 px-4 py-3 md:mx-0 md:px-0 space-y-2" style={{ background: "var(--bg, var(--surface))" }}>
        <label className="flex items-center justify-center gap-2 h-12 rounded-lg text-sm font-semibold cursor-pointer"
          style={{ background: "var(--surface2)", border: "1px dashed var(--border)", color: foto ? "#10b981" : "var(--text2)" }}>
          <Camera size={18} />
          {foto ? `Foto do caminhão: ${foto.name}` : "Foto do caminhão carregado (recomendado)"}
          <input type="file" accept="image/*" capture="environment" className="hidden"
            onChange={(e) => setFoto(e.target.files?.[0] ?? null)} />
        </label>
        {confirmando ? (
          <div className="rounded-lg p-3 space-y-3" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
            <p className="text-sm font-semibold" style={{ color: "var(--text)" }}>
              {faltam > 0
                ? `${faltam} produto(s) ainda sem conferir vão como FALTA. Finalizar mesmo assim?`
                : "Finalizar a conferência? Depois não dá para alterar."}
            </p>
            <div className="flex gap-2">
              <Button size="lg" variant="ghost" className="flex-1 h-12" onClick={() => setConfirmando(false)}>Voltar</Button>
              <Button size="lg" className="flex-1 h-12" loading={finalizando} onClick={finalizar}>Finalizar</Button>
            </div>
          </div>
        ) : (
          <Button size="lg" className="w-full h-12" onClick={() => setConfirmando(true)}>Finalizar conferência</Button>
        )}
      </div>
    </div>
  );
}
