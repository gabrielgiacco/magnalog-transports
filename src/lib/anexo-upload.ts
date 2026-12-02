// Envio de anexo em tres passos, direto para o R2 sem passar o arquivo pela
// Vercel: pede a URL presignada, sobe o arquivo e confirma o registro.
// `apiBase` e o prefixo da rota de anexos (ex.: /api/entregas/<id>/anexos).

export async function enviarAnexo(apiBase: string, file: File, tipo: string, descricao?: string) {
  const mimeType = file.type || "application/octet-stream";

  const presignRes = await fetch(apiBase, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ filename: file.name, mimeType, size: file.size }),
  });
  if (!presignRes.ok) {
    const err = await presignRes.json().catch(() => ({}));
    throw new Error(err.error || "Falha ao gerar URL");
  }
  const { uploadUrl, objectKey } = await presignRes.json();

  const putRes = await fetch(uploadUrl, { method: "PUT", headers: { "Content-Type": mimeType }, body: file });
  if (!putRes.ok) throw new Error("Falha no upload ao R2");

  const confirmRes = await fetch(apiBase, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ objectKey, filename: file.name, mimeType, size: file.size, tipo, descricao }),
  });
  if (!confirmRes.ok) throw new Error("Falha ao registrar anexo");
  return confirmRes.json();
}
