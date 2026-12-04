"use client";
import { useRef, useState } from "react";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import { Camera, Loader2 } from "lucide-react";

const MAX_SIZE = 5 * 1024 * 1024;

/**
 * Avatar do topo do menu. Clicar abre o seletor de arquivo e troca a foto do
 * proprio usuario; sem foto (ou se ela nao carregar), fica a inicial do nome.
 */
export function FotoPerfil() {
  const { data: session, update } = useSession();
  const inputRef = useRef<HTMLInputElement>(null);
  const [enviando, setEnviando] = useState(false);
  // Guarda o endereco que falhou, e nao um booleano: foto nova volta a tentar.
  const [srcComErro, setSrcComErro] = useState<string | null>(null);

  const image = session?.user?.image || null;
  const mostraFoto = !!image && image !== srcComErro;

  async function trocar(file: File) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Use uma foto JPG, PNG ou WEBP");
      return;
    }
    if (file.size > MAX_SIZE) {
      toast.error("A foto passa de 5MB");
      return;
    }
    setEnviando(true);
    const t = toast.loading("Enviando foto...");
    try {
      const r = await fetch("/api/perfil/foto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mimeType: file.type, size: file.size }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Erro ao preparar o envio");

      const put = await fetch(d.uploadUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
      if (!put.ok) throw new Error("Falha no envio da foto");

      const c = await fetch("/api/perfil/foto", { method: "PUT" });
      if (!c.ok) throw new Error((await c.json().catch(() => ({}))).error || "Erro ao salvar a foto");

      await update(); // rele o usuario do banco e traz a imagem nova para a sessao
      toast.success("Foto atualizada", { id: t });
    } catch (e: any) {
      toast.error(e.message || "Erro ao trocar a foto", { id: t });
    } finally {
      setEnviando(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => !enviando && inputRef.current?.click()}
      title="Trocar foto do perfil"
      className="group relative flex items-center justify-center w-9 h-9 min-w-[36px] rounded-full font-head text-[13px] font-black text-white"
      style={{ background: "linear-gradient(140deg,#f97316,#c2410c)", boxShadow: "0 0 16px rgba(249,115,22,.35)" }}
    >
      {mostraFoto ? (
        <img src={image!} alt="" onError={() => setSrcComErro(image)} className="w-full h-full rounded-full object-cover" />
      ) : (
        session?.user?.name?.[0]?.toUpperCase() || "?"
      )}
      <span className={`absolute inset-0 rounded-full flex items-center justify-center bg-black/50 transition-opacity ${enviando ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`}>
        {enviando ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />}
      </span>
      <span
        className="absolute -right-px -bottom-px w-[9px] h-[9px] rounded-full bg-emerald-500"
        style={{ border: "2px solid var(--sidebar-bg)" }}
      />
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) trocar(f); }}
      />
    </button>
  );
}
