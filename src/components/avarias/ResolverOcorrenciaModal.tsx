"use client";
import { useState } from "react";
import toast from "react-hot-toast";
import { AlertTriangle } from "lucide-react";
import { Button, Input, Modal, Select, Textarea } from "@/components/ui";

type Devolucao = { transportadora: string; motorista: string; placa: string; dataCarregamento: string };

const STATUS_QUE_PEDEM_DATA = ["FINALIZADO", "ENTREGUE"];

// Data de hoje no fuso local (toISOString daria o dia seguinte depois das 21h no Brasil).
const hojeLocal = () => new Date().toLocaleDateString("sv-SE");

/** Resolve a ocorrencia de uma entrega e define o status final, numa unica chamada a API. */
export function ResolverOcorrenciaModal({ entrega, onClose, onResolvida }: {
  entrega: any;
  onClose: () => void;
  onResolvida: () => void;
}) {
  const [statusFinal, setStatusFinal] = useState("FINALIZADO");
  const [resolucaoTexto, setResolucaoTexto] = useState("");
  const [dataEntrega, setDataEntrega] = useState(hojeLocal);
  const [devolucao, setDevolucao] = useState<Devolucao>({
    transportadora: "",
    motorista: entrega.motorista?.nome || "",
    placa: entrega.veiculo?.placa || "",
    dataCarregamento: hojeLocal(),
  });
  const [salvando, setSalvando] = useState(false);

  const isDevolucao = statusFinal === "DEVOLVIDO_FABRICA";
  const pedeData = STATUS_QUE_PEDEM_DATA.includes(statusFinal);

  async function confirmar() {
    if (isDevolucao) {
      if (!devolucao.transportadora.trim() || !devolucao.motorista.trim() || !devolucao.placa.trim() || !devolucao.dataCarregamento) {
        toast.error("Preencha transportadora, motorista, placa e data do carregamento");
        return;
      }
    } else if (!resolucaoTexto.trim()) {
      toast.error("Insira uma observação para a resolução");
      return;
    }
    if (pedeData && !dataEntrega) {
      toast.error("Informe a data em que a entrega foi realizada");
      return;
    }
    const ocorrencia = entrega.ocorrencias?.find((o: any) => !o.resolvida);
    if (!ocorrencia) {
      toast.error("Nenhuma ocorrência em aberto encontrada");
      return;
    }

    setSalvando(true);
    try {
      const res = await fetch(`/api/entregas/${entrega.id}/resolver-ocorrencia`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ocorrenciaId: ocorrencia.id,
          resolucao: resolucaoTexto,
          status: isDevolucao ? "FINALIZADO" : statusFinal,
          dataEntrega: pedeData ? dataEntrega : undefined,
          devolucaoFabrica: isDevolucao ? devolucao : undefined,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || err.error || "Erro ao resolver ocorrência");
      }
      toast.success("Ocorrência resolvida com sucesso!");
      onResolvida();
    } catch (error: any) {
      toast.error(error.message || "Erro ao resolver ocorrência");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Modal open onClose={onClose} title="Resolver Ocorrência" size="md">
      <div className="space-y-4">
        <div className="p-3 rounded-xl flex items-center gap-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-600">
          <AlertTriangle size={18} className="flex-shrink-0" />
          <p className="text-sm">
            Ao solucionar a ocorrência, defina o status final e registre as observações da resolução (se gerou reentrega, se foi devolvida, etc.).
          </p>
        </div>

        <div className="p-3 rounded-lg text-xs space-y-1" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
          <div className="font-semibold text-[10px] uppercase tracking-wider text-slate-400">Dados da Entrega</div>
          <div>Cliente: <strong>{entrega.razaoSocial}</strong></div>
          {entrega.ocorrencias?.[0] && (
            <div>Ocorrência Atual: <strong>{entrega.ocorrencias[0].tipo}</strong> - {entrega.ocorrencias[0].descricao}</div>
          )}
        </div>

        <Select label="Status Final da Entrega" value={statusFinal} onChange={(e) => setStatusFinal(e.target.value)}>
          <option value="FINALIZADO">Finalizado (Cobrança normal / Reentrega faturada)</option>
          <option value="ENTREGUE">Entregue (Resolvido com o cliente no local)</option>
          <option value="EM_ROTA">Em Rota (Retomar viagem)</option>
          <option value="DEVOLVIDO_FABRICA">Devolvido à Fábrica (Retorno)</option>
        </Select>

        {pedeData && (
          <Input label="Data da entrega *" type="date" value={dataEntrega} onChange={(e) => setDataEntrega(e.target.value)} />
        )}

        {isDevolucao && (
          <div className="p-3 rounded-xl space-y-3" style={{ background: "rgba(26,92,219,.06)", border: "1px solid rgba(26,92,219,.25)" }}>
            <div className="text-xs font-mono uppercase" style={{ color: "var(--accent)" }}>
              Dados do carregamento de retorno à fábrica
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input label="Transportadora *" value={devolucao.transportadora} placeholder="Ex: PORTO LOG"
                onChange={(e) => setDevolucao((d) => ({ ...d, transportadora: e.target.value }))} />
              <Input label="Motorista *" value={devolucao.motorista} placeholder="Nome completo"
                onChange={(e) => setDevolucao((d) => ({ ...d, motorista: e.target.value }))} />
              <Input label="Placa *" value={devolucao.placa} placeholder="ABC1D23"
                onChange={(e) => setDevolucao((d) => ({ ...d, placa: e.target.value.toUpperCase() }))} />
              <Input label="Data do carregamento *" type="date" value={devolucao.dataCarregamento}
                onChange={(e) => setDevolucao((d) => ({ ...d, dataCarregamento: e.target.value }))} />
            </div>
          </div>
        )}

        <Textarea label={isDevolucao ? "Observação adicional (opcional)" : "Observação da Resolução / Ocorrência Solucionada *"} rows={3}
          value={resolucaoTexto} onChange={(e) => setResolucaoTexto(e.target.value)}
          placeholder="Ex: Gerou reentrega sob NF 12345 / Devolvido ao cliente por recusa / Aguardando redespacho..." />

        <div className="flex justify-end gap-3 pt-4 border-t" style={{ borderColor: "var(--border)" }}>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={confirmar} loading={salvando}>Confirmar Resolução</Button>
        </div>
      </div>
    </Modal>
  );
}
