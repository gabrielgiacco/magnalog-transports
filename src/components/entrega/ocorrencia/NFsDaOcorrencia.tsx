"use client";

// "NF(s): 1683076" numa ocorrencia de recusa parcial. Os numeros saem das NFs desta
// entrega e das entregas derivadas; sem achar todos, mostra so a quantidade.
export function NFsDaOcorrencia({ notasIds, entrega }: { notasIds?: string[]; entrega: any }) {
  const ids = notasIds || [];
  if (ids.length === 0) return null;

  const todas: any[] = [
    ...(entrega?.notas || []),
    ...(entrega?.entregasDerivadas || []).flatMap((d: any) => d.notas || []),
  ];
  const numeros = ids.map((id) => todas.find((n) => n.id === id)?.numero).filter(Boolean);
  const texto = numeros.length === ids.length ? numeros.join(", ") : `${ids.length} NF(s)`;

  return (
    <p className="text-[11px] mt-1 font-mono text-slate-600 dark:text-neutral-300">NF(s): {texto}</p>
  );
}
