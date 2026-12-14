import { NextRequest, NextResponse } from "next/server";
import { requireApi } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { logFromRequest } from "@/lib/audit";
import { registrarStatus } from "@/lib/status-historico";

// Recusa parcial: parte das NFs da entrega volta e as outras foram entregues.
// As NFs que voltaram saem para uma entrega nova, com o destino escolhido. A
// original fica como registro (ocorrencia resolvida, NFs restantes) e NAO muda
// de status aqui: quem marca as demais como entregues e o fluxo normal de
// status, no cliente.

const DESTINOS = {
  NOVA_ENTREGA: { status: "PROGRAMADO", rotulo: "nova entrega", prefixo: null },
  DEPOSITO: { status: "OCORRENCIA", rotulo: "guardada no depósito", prefixo: "Aguardando decisão no depósito" },
  FABRICA: { status: "OCORRENCIA", rotulo: "retorno à fábrica", prefixo: "Aguardando retirada pela fábrica" },
  DESCARTE: { status: "OCORRENCIA", rotulo: "descartada", prefixo: null },
} as const;
type Destino = keyof typeof DESTINOS;
const DESTINOS_VALIDOS = Object.keys(DESTINOS);

const somar = (notas: { pesoBruto: number; volumes: number }[]) => ({
  pesoTotal: notas.reduce((s, n) => s + n.pesoBruto, 0),
  volumeTotal: notas.reduce((s, n) => s + n.volumes, 0),
});

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireApi();
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => ({}));
  const tipo = typeof body.tipo === "string" ? body.tipo.trim() : "";
  const descricao = typeof body.descricao === "string" ? body.descricao.trim() : "";
  const destino = body.destino as Destino;
  const notaIds: string[] = Array.isArray(body.notaIds)
    ? Array.from(new Set<string>(body.notaIds.filter((x: unknown) => typeof x === "string" && x !== "")))
    : [];

  if (!tipo || !descricao) {
    return NextResponse.json({ error: "Tipo e descrição são obrigatórios" }, { status: 400 });
  }
  if (!DESTINOS_VALIDOS.includes(destino)) {
    return NextResponse.json({ error: "Escolha o que fazer com a NF que voltou" }, { status: 400 });
  }

  const original = await prisma.entrega.findUnique({
    where: { id: params.id },
    include: { notas: { orderBy: { createdAt: "asc" } } },
  });
  if (!original) {
    return NextResponse.json({ error: "Entrega não encontrada" }, { status: 404 });
  }

  const idsDaEntrega = original.notas.map((n) => n.id);
  if (notaIds.length === 0 || notaIds.some((id) => !idsDaEntrega.includes(id))) {
    return NextResponse.json({ error: "Informe as NFs que voltaram; todas precisam ser desta entrega" }, { status: 400 });
  }
  if (notaIds.length >= idsDaEntrega.length) {
    return NextResponse.json(
      { error: "Recusa parcial precisa deixar ao menos uma NF na entrega. Se voltou tudo, use a ocorrência comum." },
      { status: 400 },
    );
  }

  const cfg = DESTINOS[destino];
  const agora = new Date();
  const voltadas = original.notas.filter((n) => notaIds.includes(n.id));
  const ficaram = original.notas.filter((n) => !notaIds.includes(n.id));
  const numeros = voltadas.map((n) => n.numero).join(", ");
  // Codigo da entrega nova: numeros das NFs que voltaram + sufixo, como a reentrega faz.
  const codigoNova = voltadas.map((n) => n.numero).join(" / ") + "-R" + Math.floor(Math.random() * 1000);
  const textoNova = `${cfg.prefixo ? cfg.prefixo + " — " : ""}recusa parcial da entrega ${original.codigo}: ${descricao}`;

  // Tudo numa transacao: sem ela, uma falha no meio deixava NFs sem entrega
  // ou a original com a ocorrencia gravada e as NFs ainda la.
  let nova;
  try {
    nova = await prisma.$transaction(async (tx) => {
      // Frete e custos ficam zerados: o frete ja foi cobrado na entrega original.
      // Paletes ficam em 0 porque dependem do veiculo e sao informados depois.
      const clone = await tx.entrega.create({
        data: {
          codigo: codigoNova,
          entregaOrigemId: original.id,
          cnpj: original.cnpj,
          razaoSocial: original.razaoSocial,
          cidade: original.cidade,
          uf: original.uf,
          endereco: original.endereco,
          bairro: original.bairro,
          cep: original.cep,
          latitude: original.latitude,
          longitude: original.longitude,
          clienteId: original.clienteId,
          dataChegada: original.dataChegada,
          ...somar(voltadas),
          status: cfg.status,
          statusCanhoto: "PENDENTE",
          observacoes: `Recusa parcial da entrega ${original.codigo} (${tipo}).`,
        },
      });

      // Destino com ocorrencia: aberta (depósito / fábrica) ou já baixada (descarte).
      if (destino !== "NOVA_ENTREGA") {
        await tx.ocorrencia.create({
          data: {
            entregaId: clone.id,
            tipo,
            descricao: textoNova,
            notasIds: notaIds,
            ...(destino === "DESCARTE" ? { resolvida: true, resolvidaEm: agora, resolucao: "Descartada" } : {}),
          },
        });
      }

      // Registro na original: a pendencia passou para a entrega nova.
      await tx.ocorrencia.create({
        data: {
          entregaId: original.id,
          tipo,
          descricao: `${descricao} — NF(s) devolvida(s): ${numeros}; demais entregues.`,
          notasIds: notaIds,
          resolvida: true,
          resolvidaEm: agora,
          resolucao: `NF(s) ${numeros} separada(s): ${cfg.rotulo} — entrega ${codigoNova}`,
        },
      });

      const movidas = await tx.notaFiscal.updateMany({
        where: { id: { in: notaIds }, entregaId: original.id },
        data: { entregaId: clone.id },
      });
      if (movidas.count !== notaIds.length) {
        throw new Error("Alguma NF não estava mais nesta entrega; nada foi gravado.");
      }

      await tx.entrega.update({ where: { id: original.id }, data: somar(ficaram) });

      return clone;
    });
  } catch (e) {
    console.error("[ocorrencia-parcial] falha ao separar NFs:", e);
    return NextResponse.json({ error: "Não foi possível registrar a recusa parcial. Nada foi alterado." }, { status: 500 });
  }

  await registrarStatus(prisma, { entregaId: nova.id, de: null, para: cfg.status }, "EQUIPE", auth.user.id);

  await logFromRequest(req, "OCORRENCIA_CRIADA", {
    user: { id: auth.user.id, email: auth.user.email, name: auth.user.nome, role: auth.user.role },
    recursoTipo: "entrega",
    recursoId: original.id,
    recursoDesc: `${original.codigo} · recusa parcial → ${codigoNova}`,
    detalhes: {
      acao: "RECUSA_PARCIAL",
      tipo,
      destino,
      notaIds,
      numeros,
      novaEntregaId: nova.id,
      novaEntregaCodigo: codigoNova,
    },
  });

  return NextResponse.json({ ok: true, novaEntregaId: nova.id, novaEntregaCodigo: codigoNova });
}
