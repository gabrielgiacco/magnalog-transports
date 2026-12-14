"use client";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { formatDate, STATUS_LABELS } from "@/lib/utils";

// Faixas no topo da entrega que faz parte de uma recusa parcial: de onde ela veio
// (se for uma entrega de retorno) e para onde as NFs que voltaram seguiram.
export function VinculoRecusaParcial({ entrega }: { entrega: any }) {
  const origem = entrega?.entregaOrigem;
  const derivadas: any[] = entrega?.entregasDerivadas || [];
  if (!origem && derivadas.length === 0) return null;
  const ocorrenciaOrigem = origem?.ocorrencias?.[0];

  return (
    <div className="space-y-2">
      {origem && (
        <div className="p-3 rounded-xl border flex items-start gap-3 bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300">
          <AlertTriangle size={16} className="flex-shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <div>
              Esta NF voltou numa recusa parcial da entrega{" "}
              <Link href={`/entregas/${origem.id}`} className="font-mono font-bold underline">{origem.codigo}</Link>.
            </div>
            {ocorrenciaOrigem && (
              <div className="text-slate-600 dark:text-neutral-300">
                <strong>{ocorrenciaOrigem.tipo}</strong> · {formatDate(ocorrenciaOrigem.createdAt)}: {ocorrenciaOrigem.descricao}
              </div>
            )}
          </div>
        </div>
      )}
      {derivadas.length > 0 && (
        <div className="p-3 rounded-xl border flex items-start gap-3 bg-sky-500/10 border-sky-500/30 text-sky-800 dark:text-sky-300">
          <AlertTriangle size={16} className="flex-shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <div>NF(s) desta entrega voltaram e seguiram para:</div>
            <ul className="space-y-0.5">
              {derivadas.map((d) => {
                const nfs = (d.notas || []).map((n: any) => n.numero).join(", ");
                return (
                  <li key={d.id}>
                    <Link href={`/entregas/${d.id}`} className="font-mono font-bold underline">{d.codigo}</Link>
                    {nfs && <span> (NF {nfs})</span>} · {STATUS_LABELS[d.status] ?? d.status}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
