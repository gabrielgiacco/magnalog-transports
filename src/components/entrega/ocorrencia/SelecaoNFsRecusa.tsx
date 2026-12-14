"use client";

export type NotaResumo = { id: string; numero: string };

// Lista de NFs da entrega. Marcada = a NF teve o problema (voltou).
export function SelecaoNFsRecusa({
  notas,
  marcadas,
  onToggle,
}: {
  notas: NotaResumo[];
  marcadas: string[];
  onToggle: (id: string) => void;
}) {
  return (
    <div>
      <div className="text-sm font-semibold mb-2">Quais NFs tiveram o problema?</div>
      <div className="space-y-1.5">
        {notas.map((n) => (
          <label key={n.id} className="flex items-center gap-2.5 p-2.5 rounded-lg border cursor-pointer" style={{ borderColor: "var(--border)" }}>
            <input
              type="checkbox"
              checked={marcadas.includes(n.id)}
              onChange={() => onToggle(n.id)}
              className="w-4 h-4"
            />
            <span className="font-mono text-sm font-semibold">NF {n.numero}</span>
          </label>
        ))}
      </div>
    </div>
  );
}
