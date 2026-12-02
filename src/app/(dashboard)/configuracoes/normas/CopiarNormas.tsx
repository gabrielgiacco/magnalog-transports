"use client";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Button, Modal } from "@/components/ui";
import { ComboboxOption, ComboboxPesquisa } from "@/components/ui/ComboboxPesquisa";

type Filial = { cnpj: string; razaoSocial: string; cidade: string | null };

const formatCnpj = (v: string) => v.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");

/** Copia normas de um CNPJ para outra filial da mesma empresa. */
export function CopiarNormas({ open, onClose, clientes, fornecedores, onCopiado }: {
  open: boolean; onClose: () => void; clientes: ComboboxOption[]; fornecedores: ComboboxOption[]; onCopiado: () => void;
}) {
  const [origem, setOrigem] = useState("");
  const [destino, setDestino] = useState("");
  const [fornecedor, setFornecedor] = useState("");
  const [filiais, setFiliais] = useState<Filial[]>([]);
  const [copiando, setCopiando] = useState(false);

  useEffect(() => {
    setDestino("");
    setFiliais([]);
    if (origem.length !== 14) return;
    fetch(`/api/normas-paletizacao/filiais?cnpj=${origem}`).then((r) => r.json()).then((d) => setFiliais(d.filiais || [])).catch(() => {});
  }, [origem]);

  const outras = filiais.filter((f) => f.cnpj !== origem);

  const copiar = async () => {
    setCopiando(true);
    try {
      const r = await fetch("/api/normas-paletizacao/copiar", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ origemCnpj: origem, destinoCnpj: destino, fornecedorCnpj: fornecedor }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      toast.success(`${d.copiadas} normas copiadas${d.confirmadasMantidas ? ` · ${d.confirmadasMantidas} confirmadas no destino mantidas` : ""}`);
      onCopiado();
      onClose();
    } catch (e: any) {
      toast.error(e.message || "Erro ao copiar");
    } finally {
      setCopiando(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Copiar normas para outra filial" size="md">
      <div className="space-y-4">
        <ComboboxPesquisa label="Copiar de (CNPJ de origem)" options={clientes} value={origem} onChange={setOrigem} />
        <div className="space-y-2">
          <div className="text-[10px] uppercase tracking-widest font-mono" style={{ color: "var(--text3)" }}>Para (filial da mesma empresa)</div>
          {origem && outras.length === 0 && <div className="text-xs text-amber-400">Nenhum outro CNPJ desta empresa recebeu carga.</div>}
          {outras.map((f) => (
            <label key={f.cnpj} className="flex items-center gap-2 text-xs cursor-pointer">
              <input type="radio" name="destino" checked={destino === f.cnpj} onChange={() => setDestino(f.cnpj)} />
              <span className="font-mono">{formatCnpj(f.cnpj)}</span> {f.razaoSocial}{f.cidade ? ` · ${f.cidade}` : ""}
            </label>
          ))}
        </div>
        <ComboboxPesquisa label="Só deste fornecedor (vazio = todos)" options={fornecedores} value={fornecedor} onChange={setFornecedor} />
        <div className="text-[11px]" style={{ color: "var(--text3)" }}>
          Normas confirmadas pelo conferente no destino não são sobrescritas.
        </div>
        <div className="flex justify-end">
          <Button loading={copiando} disabled={!origem || !destino} onClick={copiar}>Copiar normas</Button>
        </div>
      </div>
    </Modal>
  );
}
