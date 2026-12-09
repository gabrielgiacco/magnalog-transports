import { NextRequest, NextResponse } from "next/server";
import { requireApi } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import * as XLSX from "xlsx";

export const dynamic = "force-dynamic";

const money = (n: number) => Number((n || 0).toFixed(2));

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const auth = await requireApi(["ADMIN", "FINANCEIRO"]);
    if (!auth.ok) return auth.response;

    const fatura = await prisma.faturaTransportadora.findUnique({
      where: { id: params.id },
      include: { itens: { orderBy: { createdAt: "asc" } } },
    });
    if (!fatura) return NextResponse.json({ error: "Não encontrada" }, { status: 404 });

    // A linha da fatura guarda só o id da entrega: a data de entrega vem da própria entrega.
    const entregas = await prisma.entrega.findMany({
      where: { id: { in: fatura.itens.map((it) => it.entregaId) } },
      select: { id: true, dataEntrega: true },
    });
    const dataPorEntrega = new Map(entregas.map((e) => [e.id, e.dataEntrega]));
    const fmtData = (d: Date | null | undefined) =>
      d ? d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "";

    // Cada linha repete o valor cheio do CT-e; somar as linhas contaria o mesmo
    // CT-e uma vez por entrega. Aqui cada CT-e entra uma vez só.
    const cteTotal = new Map(fatura.itens.map((it) => [it.cteId ?? it.cteNumero ?? it.id, it.cteValorTotal]));
    const totalCTe = Array.from(cteTotal.values()).reduce((s, v) => s + v, 0);

    const rows = fatura.itens.map((it) => ({
      "Data Entrega": fmtData(dataPorEntrega.get(it.entregaId)),
      "NFs": it.nfs || "",
      "Cliente": it.destinatarioRazao || "",
      "Cidade": it.cidade || "",
      "Cód. Entrega": it.codigoEntrega,
      "CT-e": it.cteNumero || "",
      "Valor CT-e": money(it.cteValorTotal),
      "% CT-e": money(it.valorPercentualCTE),
      "Taxa Entrega": money(it.valorTaxaEntrega),
      "Paletização": money(it.valorPaletizacao),
      "Armazenagem": money(it.valorArmazenagem),
      "Diária": money(it.valorDiaria),
      "Descarga": money(it.valorDescarga),
      "Total": money(it.subtotal),
    }));

    rows.push({
      "Data Entrega": "",
      "NFs": "",
      "Cliente": "",
      "Cidade": "",
      "Cód. Entrega": "",
      "CT-e": "TOTAIS",
      "Valor CT-e": money(totalCTe),
      "% CT-e": money(fatura.valorPercentualCTE),
      "Taxa Entrega": money(fatura.valorTaxaEntrega),
      "Paletização": money(fatura.valorPaletizacao),
      "Armazenagem": money(fatura.valorArmazenagem),
      "Diária": money(fatura.valorDiarias),
      "Descarga": money(fatura.valorDescarga),
      "Total": money(fatura.valorTotal),
    });

    const ws = XLSX.utils.json_to_sheet(rows);
    ws["!cols"] = [
      { wch: 12 }, { wch: 14 }, { wch: 30 }, { wch: 20 }, { wch: 12 }, { wch: 10 },
      { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 10 }, { wch: 12 }, { wch: 12 },
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Faturamento");

    const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
    const filename = `${fatura.numero}_${fatura.transportadoraNome.replace(/[^a-zA-Z0-9]/g, "_")}.xlsx`;

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
