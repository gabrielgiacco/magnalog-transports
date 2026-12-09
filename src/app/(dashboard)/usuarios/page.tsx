"use client";
import { useEffect, useState, useCallback } from "react";
import toast from "react-hot-toast";
import { Topbar } from "@/components/layout/Topbar";
import { Button, Card, Loading, Empty, StatusBadge, Modal, Input, Select, Table, Th, Td, Tr } from "@/components/ui";
import { Plus, Edit2, Shield, UserCheck, UserX, Trash2 } from "lucide-react";
import { formatDate, formatCNPJ } from "@/lib/utils";
import { SeletorFornecedores, type FornecedorCatalogo } from "./SeletorFornecedores";

type FormUsuario = { name: string; email: string; role: string; password: string; fornecedores: string[] };
const FORM_VAZIO: FormUsuario = { name: "", email: "", role: "OPERACIONAL", password: "", fornecedores: [] };

export default function UsuariosPage() {
  const [usuarios, setUsuarios] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState<FormUsuario>(FORM_VAZIO);
  // Fornecedores com NF no sistema: alimenta o seletor e os nomes da tabela
  const [catalogo, setCatalogo] = useState<FornecedorCatalogo[]>([]);
  const nomeFornecedor = (cnpj: string) => catalogo.find((f) => f.cnpj === cnpj)?.razao || formatCNPJ(cnpj);
  const [saving, setSaving] = useState(false);
  const [excluindo, setExcluindo] = useState<any>(null);   // usuario aguardando confirmacao
  const [bloqueio, setBloqueio] = useState<string | null>(null); // 409: historico segura a exclusao
  const [fotoAberta, setFotoAberta] = useState<any>(null);   // foto de perfil ampliada
  const [senhaGerada, setSenhaGerada] = useState<string | null>(null); // senha de usuario novo, mostrada uma vez

  const fetch_ = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/usuarios");
    if (res.ok) setUsuarios(await res.json());
    setLoading(false);
  }, []);

  useEffect(() => { fetch_(); }, [fetch_]);
  useEffect(() => {
    fetch("/api/usuarios/fornecedores")
      .then((r) => (r.ok ? r.json() : { fornecedores: [] }))
      .then((d) => setCatalogo(d.fornecedores || []))
      .catch(() => {});
  }, []);
  const set = (k: "name" | "email" | "role" | "password", v: string) => setForm((f) => ({ ...f, [k]: v }));

  function openNew() {
    setEditing(null);
    setForm(FORM_VAZIO);
    setShowModal(true);
  }
  function openEdit(u: any) {
    setEditing(u);
    setForm({ name: u.name || "", email: u.email || "", role: u.role, password: "", fornecedores: u.fornecedoresAutorizados?.map((f: any) => f.cnpjEmitente) || [] });
    setShowModal(true);
  }

  async function handleSave() {
    if (!form.name || !form.email) { toast.error("Nome e email são obrigatórios"); return; }
    setSaving(true);
    try {
      // A lista vai sempre como esta: editar um usuario de outro perfil nao
      // apaga fornecedores (ADMIN usa os dele para ver o portal como cliente)
      const cnpjs = form.fornecedores;
      const { fornecedores: _f, ...dados } = form;
      if (editing) {
        const body: any = { id: editing.id, name: form.name, role: form.role, fornecedoresAutorizados: cnpjs };
        if (form.password) body.password = form.password;
        const res = await fetch("/api/usuarios", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error);
      } else {
        const res = await fetch("/api/usuarios", { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...dados, fornecedoresAutorizados: cnpjs }) });
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error);
        const criado = await res.json();
        if (criado.senhaGerada) setSenhaGerada(criado.senhaGerada);
      }
      toast.success(editing ? "Usuário atualizado" : "Usuário criado!");
      setShowModal(false);
      fetch_();
    } catch (e: any) { toast.error(e?.message || "Erro ao salvar"); }
    finally { setSaving(false); }
  }

  async function toggleAprovado(u: any) {
    await fetch("/api/usuarios", { method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: u.id, aprovado: !u.aprovado }) });
    fetch_();
    toast.success(u.aprovado ? "Acesso revogado" : "Acesso aprovado");
  }

  async function toggleAtivo(u: any) {
    const res = await fetch("/api/usuarios", { method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: u.id, ativo: !u.ativo }) });
    fetch_();
    return res.ok;
  }

  function openExcluir(u: any) {
    setBloqueio(null);
    setExcluindo(u);
  }

  async function handleExcluir() {
    if (!excluindo) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/usuarios?id=${encodeURIComponent(excluindo.id)}`, { method: "DELETE" });
      const r = await res.json().catch(() => ({}));
      if (res.status === 409) { setBloqueio(r.error || "Usuário tem histórico. Desative em vez de excluir."); return; }
      if (!res.ok) throw new Error(r.error);
      toast.success("Usuário excluído");
      setExcluindo(null);
      fetch_();
    } catch (e: any) { toast.error(e?.message || "Erro ao excluir"); }
    finally { setSaving(false); }
  }

  async function desativarEmVez() {
    const ok = excluindo?.ativo ? await toggleAtivo(excluindo) : true;
    if (ok) toast.success("Usuário desativado"); else toast.error("Erro ao desativar");
    setExcluindo(null);
  }

  const getInitials = (name: string) => (name || "?").split(" ").map((w: string) => w[0]).slice(0, 2).join("").toUpperCase();

  return (
    <>
      <Topbar title="Usuários & Permissões" subtitle="Gerenciamento de acessos ao sistema"
        actions={<Button onClick={openNew}><Plus size={15} /> Novo Usuário</Button>} />

      <div className="flex-1 overflow-y-auto p-3 sm:p-6">
        {loading ? <Loading /> : usuarios.length === 0 ? <Empty icon="👥" text="Nenhum usuário" /> : (
          <Card className="p-0 overflow-hidden">
            <Table>
              <thead>
                <tr>
                  <Th>Usuário</Th><Th>Email</Th><Th>Role</Th>
                  <Th>Aprovado</Th><Th>Ativo</Th><Th>Cadastro</Th>
                  <Th>Fornecedores (portal)</Th><Th></Th>
                </tr>
              </thead>
              <tbody>
                {usuarios.map((u) => (
                  <Tr key={u.id}>
                    <Td>
                      <div className="flex items-center gap-3">
                        {u.image ? (
                          <button type="button" onClick={() => setFotoAberta(u)} title="Ver foto" className="flex-shrink-0">
                            <img src={u.image} alt="" className="w-8 h-8 rounded-full object-cover hover:ring-2 hover:ring-[var(--accent)] transition-all" />
                          </button>
                        ) : (
                          <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-black text-white flex-shrink-0"
                            style={{ background: "linear-gradient(135deg,var(--accent),#8b5cf6)" }}>
                            {getInitials(u.name)}
                          </div>
                        )}
                        <span className="font-semibold text-sm">{u.name || "—"}</span>
                      </div>
                    </Td>
                    <Td><span className="text-xs font-mono" style={{ color: "var(--text2)" }}>{u.email}</span></Td>
                    <Td><StatusBadge status={u.role} /></Td>
                    <Td>
                      <button onClick={() => toggleAprovado(u)}
                        className={`flex items-center gap-1.5 text-xs px-2 py-1 rounded-lg transition-all ${u.aprovado
                          ? "bg-emerald-400/10 text-emerald-400 border border-emerald-400/30 hover:bg-emerald-400/20"
                          : "bg-red-400/10 text-red-400 border border-red-400/30 hover:bg-red-400/20"}`}>
                        {u.aprovado ? <UserCheck size={12} /> : <UserX size={12} />}
                        {u.aprovado ? "Aprovado" : "Pendente"}
                      </button>
                    </Td>
                    <Td>
                      <button onClick={() => toggleAtivo(u)}
                        className={`text-xs px-2 py-1 rounded-lg transition-all ${u.ativo
                          ? "bg-emerald-400/10 text-emerald-400 border border-emerald-400/30"
                          : "bg-slate-400/10 text-slate-400 border border-slate-400/30"}`}>
                        {u.ativo ? "Ativo" : "Inativo"}
                      </button>
                    </Td>
                    <Td><span className="text-xs font-mono" style={{ color: "var(--text3)" }}>{formatDate(u.createdAt)}</span></Td>
                    <Td>
                      <div className="flex flex-wrap gap-1">
                        {/* Um selo por fornecedor (nome), nao por CNPJ: filiais do mesmo viram um so */}
                        {Array.from(new Set<string>(u.fornecedoresAutorizados?.map((f: any) => nomeFornecedor(f.cnpjEmitente)) || [])).slice(0, 2).map((nome) => (
                          <span key={nome} className="text-[10px] px-1.5 py-0.5 rounded max-w-[160px] truncate"
                            title={u.fornecedoresAutorizados.map((f: any) => `${nomeFornecedor(f.cnpjEmitente)} — ${formatCNPJ(f.cnpjEmitente)}`).join("\n")}
                            style={{ background: "var(--surface2)", color: "var(--text2)", border: "1px solid var(--border)" }}>
                            {nome}
                          </span>
                        ))}
                        {new Set(u.fornecedoresAutorizados?.map((f: any) => nomeFornecedor(f.cnpjEmitente)) || []).size > 2 && (
                          <span className="text-[9px] font-mono" style={{ color: "var(--text3)" }}>
                            +{new Set(u.fornecedoresAutorizados.map((f: any) => nomeFornecedor(f.cnpjEmitente))).size - 2}
                          </span>
                        )}
                        {u.fornecedoresAutorizados?.length === 0 && <span className="text-[10px]" style={{ color: "var(--text3)" }}>—</span>}
                      </div>
                    </Td>
                    <Td>
                      <div className="flex items-center gap-1.5">
                        <button onClick={() => openEdit(u)} title="Editar" className="p-1.5 rounded-lg transition-all hover:opacity-70"
                          style={{ background: "var(--surface2)", color: "var(--text2)" }}>
                          <Edit2 size={13} />
                        </button>
                        <button onClick={() => openExcluir(u)} title="Excluir" className="p-1.5 rounded-lg transition-all hover:opacity-70"
                          style={{ background: "rgba(255,77,79,.1)", color: "#f87171" }}>
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </Card>
        )}
      </div>

      <Modal open={showModal} onClose={() => setShowModal(false)} title={editing ? "Editar Usuário" : "👤 Novo Usuário"} size={form.role === "CLIENTE" || form.role === "ADMIN" ? "md" : "sm"}>
        <div className="space-y-4">
          <Input label="Nome *" value={form.name} onChange={(e) => set("name", e.target.value)} />
          <Input label="Email *" type="email" value={form.email} onChange={(e) => set("email", e.target.value)} disabled={!!editing} />
          <Select label="Role / Perfil" value={form.role} onChange={(e) => set("role", e.target.value)}>
            <option value="ADMIN">Admin — acesso total</option>
            <option value="FINANCEIRO">Financeiro — operação + financeiro</option>
            <option value="OPERACIONAL">Operacional — sem financeiro</option>
            <option value="CONFERENTE">Conferente — kanban, conferência e consulta</option>
            <option value="CLIENTE">Cliente — portal externo</option>
          </Select>
          <Input label={editing ? "Nova Senha (deixe vazio para manter)" : "Senha"} type="password"
            value={form.password} onChange={(e) => set("password", e.target.value)} placeholder="Mínimo 8 caracteres" />
          {(form.role === "CLIENTE" || form.role === "ADMIN") && (
            <SeletorFornecedores catalogo={catalogo} value={form.fornecedores}
              onChange={(cnpjs) => setForm((f) => ({ ...f, fornecedores: cnpjs }))} />
          )}
        </div>
        <div className="flex justify-end gap-3 mt-6 pt-4" style={{ borderTop: "1px solid var(--border)" }}>
          <Button variant="ghost" onClick={() => setShowModal(false)}>Cancelar</Button>
          <Button onClick={handleSave} loading={saving}>{editing ? "Salvar" : "Criar"}</Button>
        </div>
      </Modal>

      <Modal open={!!excluindo} onClose={() => setExcluindo(null)} title="Excluir usuário" size="sm">
        {bloqueio ? (
          <div className="space-y-4">
            <p className="text-sm" style={{ color: "var(--text2)" }}>{bloqueio}</p>
            <div className="flex justify-end gap-3 pt-4" style={{ borderTop: "1px solid var(--border)" }}>
              <Button variant="ghost" onClick={() => setExcluindo(null)}>Fechar</Button>
              {excluindo?.ativo && <Button onClick={desativarEmVez}>Desativar em vez disso</Button>}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm" style={{ color: "var(--text2)" }}>
              Excluir <b>{excluindo?.name || excluindo?.email}</b>? Ele some da lista, o e-mail fica livre e ele não entra mais.
              Isso não pode ser desfeito.
            </p>
            <div className="flex justify-end gap-3 pt-4" style={{ borderTop: "1px solid var(--border)" }}>
              <Button variant="ghost" onClick={() => setExcluindo(null)}>Cancelar</Button>
              <Button variant="danger" onClick={handleExcluir} loading={saving}>Excluir</Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={!!senhaGerada} onClose={() => setSenhaGerada(null)} title="Senha inicial do usuário" size="sm">
        <div className="space-y-4">
          <p className="text-sm" style={{ color: "var(--text2)" }}>
            Nenhuma senha foi informada, então uma senha aleatória foi criada. Copie e repasse ao usuário agora:
            ela não será mostrada de novo.
          </p>
          <div className="flex items-center gap-2">
            <code className="flex-1 break-all rounded-lg px-3 py-2 text-sm font-mono" style={{ background: "var(--bg2, #f1f5f9)", border: "1px solid var(--border)" }}>{senhaGerada}</code>
            <Button onClick={() => { navigator.clipboard.writeText(senhaGerada || ""); toast.success("Senha copiada"); }}>Copiar</Button>
          </div>
        </div>
        <div className="flex justify-end gap-3 mt-6 pt-4" style={{ borderTop: "1px solid var(--border)" }}>
          <Button variant="ghost" onClick={() => setSenhaGerada(null)}>Fechar</Button>
        </div>
      </Modal>

      <Modal open={!!fotoAberta} onClose={() => setFotoAberta(null)} title={fotoAberta?.name || "Foto do perfil"} size="sm">
        {fotoAberta?.image && (
          <img src={fotoAberta.image} alt={fotoAberta.name || ""} className="w-full max-h-[70vh] object-contain rounded-xl" />
        )}
      </Modal>
    </>
  );
}
