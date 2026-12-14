"use client";
import { useState } from "react";
import toast from "react-hot-toast";
import { Button, Modal, Select, Textarea } from "@/components/ui";
import { SelecaoNFsRecusa, type NotaResumo } from "./SelecaoNFsRecusa";
import { DestinoRetornoOpcoes } from "./DestinoRetornoOpcoes";
import { DemaisEntreguesCampos, type StatusDemais } from "./DemaisEntreguesCampos";
import { TIPOS_OCORRENCIA, rotuloTipo, hojeLocal, type DestinoRetorno } from "./tipos";

export type ResultadoRecusaParcial = {
  novaEntregaId: string;
  novaEntregaCodigo: string;
  // Data local AAAA-MM-DD da entrega das demais NFs
  dataEntrega: string;
  status: StatusDemais;
};

type Props = {
  onClose: () => void;
  entrega: { id: string; notas: NotaResumo[] };
  /** Ocorrencia comum: recebe a entrega atualizada (ocorrencia gravada, status OCORRENCIA). */
  onRegistrada: (entregaAtualizada: any) => void;
  /** Recusa parcial: a NF que voltou ja saiu para a entrega nova. A pagina marca as demais como entregues. */
  onParcialRegistrada: (r: ResultadoRecusaParcial) => void;
};

const JSON_HEADERS = { "Content-Type": "application/json" };

// Montado pela pagina so enquanto aberto: o estado zera a cada abertura.
export function RegistrarOcorrenciaModal({ onClose, entrega, onRegistrada, onParcialRegistrada }: Props) {
  const [tipo, setTipo] = useState("ATRASO");
  const [descricao, setDescricao] = useState("");
  // NFs SEM problema (ficaram na entrega). Vazio = todas tiveram o problema (fluxo comum).
  const [entreguesIds, setEntreguesIds] = useState<string[]>([]);
  const [destino, setDestino] = useState<DestinoRetorno | null>(null);
  const [dataEntrega, setDataEntrega] = useState(hojeLocal());
  const [statusDemais, setStatusDemais] = useState<StatusDemais>("ENTREGUE");
  const [saving, setSaving] = useState(false);

  const multi = entrega.notas.length > 1;
  const entregues = entrega.notas.filter((n) => entreguesIds.includes(n.id));
  const voltaram = entrega.notas.filter((n) => !entreguesIds.includes(n.id));
  const parcial = multi && entregues.length > 0;

  function toggleNota(id: string) {
    setEntreguesIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  }

  const buscarEntrega = () => fetch(`/api/entregas/${entrega.id}`).then((r) => r.json());

  // Fluxo de sempre: ocorrencia + status OCORRENCIA. Mesmas chamadas da versao anterior da pagina.
  async function registrarComum() {
    const ocRes = await fetch(`/api/entregas/${entrega.id}/ocorrencia`, {
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify({ tipo, descricao }),
    });
    if (!ocRes.ok) {
      const err = await ocRes.json().catch(() => ({}));
      toast.error(err.message || err.error || "Erro ao registrar ocorrência");
      return;
    }
    const stRes = await fetch(`/api/entregas/${entrega.id}`, {
      method: "PUT",
      headers: JSON_HEADERS,
      body: JSON.stringify({ status: "OCORRENCIA" }),
    });
    if (!stRes.ok) {
      const err = await stRes.json().catch(() => ({}));
      toast.error(err.message || err.error || "Ocorrência gravada, mas não foi possível mudar o status da entrega");
      onRegistrada(await buscarEntrega());
      return;
    }
    onRegistrada(await buscarEntrega());
    toast.success("Ocorrência registrada");
    onClose();
  }

  // Separa as NFs que voltaram. Se o passo seguinte (marcar as demais como entregues) falhar,
  // a separacao ja esta gravada e consistente: a pagina avisa.
  async function registrarParcial() {
    const r = await fetch(`/api/entregas/${entrega.id}/ocorrencia-parcial`, {
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify({ tipo, descricao, notaIds: voltaram.map((n) => n.id), destino }),
    });
    const body = await r.json().catch(() => ({}));
    if (!r.ok) {
      toast.error(body.error || body.message || "Erro ao registrar a recusa parcial");
      return;
    }
    onParcialRegistrada({
      novaEntregaId: body.novaEntregaId,
      novaEntregaCodigo: body.novaEntregaCodigo,
      dataEntrega,
      status: statusDemais,
    });
    onClose();
  }

  async function handleRegistrar() {
    if (!descricao) { toast.error("Descreva a ocorrência"); return; }
    if (parcial) {
      if (voltaram.length === 0) { toast.error("Marque ao menos uma NF que voltou"); return; }
      if (!destino) { toast.error("Escolha o que fazer com a(s) NF(s) que voltou(aram)"); return; }
      if (!dataEntrega) { toast.error("Informe a data de entrega das demais NFs"); return; }
    }
    setSaving(true);
    try {
      if (parcial) await registrarParcial();
      else await registrarComum();
    } catch (err: any) {
      toast.error(err.message || "Erro ao registrar ocorrência");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open onClose={onClose} title="Registrar Ocorrência" size={parcial ? "lg" : "sm"}>
      <div className="space-y-4">
        <Select label="Tipo" value={tipo} onChange={(e) => setTipo(e.target.value)}>
          {TIPOS_OCORRENCIA.map((t) => (
            <option key={t} value={t}>{rotuloTipo(t)}</option>
          ))}
        </Select>
        <Textarea label="Descrição *" value={descricao} onChange={(e) => setDescricao(e.target.value)} rows={4} />

        {multi && (
          <>
            <SelecaoNFsRecusa
              notas={entrega.notas}
              marcadas={voltaram.map((n) => n.id)}
              onToggle={toggleNota}
            />
            {voltaram.length === 0 && (
              <p className="text-xs text-red-600">
                Marque ao menos uma NF que voltou. Para devolver a entrega toda, marque todas.
              </p>
            )}
          </>
        )}

        {parcial && (
          <>
            <DemaisEntreguesCampos
              entregues={entregues}
              dataEntrega={dataEntrega}
              onData={setDataEntrega}
              status={statusDemais}
              onStatus={setStatusDemais}
            />
            <div className="space-y-2">
              <div className="text-sm font-semibold">O que fazer com a(s) NF(s) que voltou(aram)?</div>
              <DestinoRetornoOpcoes valor={destino} onChange={setDestino} />
            </div>
          </>
        )}
      </div>
      <div className="flex justify-end gap-3 mt-6 pt-4 border-t">
        <Button variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button variant="danger" onClick={handleRegistrar} loading={saving}>
          {parcial ? "Registrar recusa parcial" : "Registrar"}
        </Button>
      </div>
    </Modal>
  );
}
