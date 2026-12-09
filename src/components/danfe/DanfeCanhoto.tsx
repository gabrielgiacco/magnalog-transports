import type { DanfeData } from "@/lib/danfe-parser";

// Canhoto padrao do DANFE (topo da folha): o recebedor data e assina, e o
// motorista destaca na linha pontilhada e traz de volta como comprovante.
export function DanfeCanhoto({ data }: { data: DanfeData }) {
  const { emitente, destinatario, totais } = data;
  const valor = totais.vNf.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const endereco = [destinatario.endereco, destinatario.bairro, destinatario.municipio && `${destinatario.municipio}/${destinatario.uf}`]
    .filter(Boolean)
    .join(" - ");

  return (
    <>
      <table className="danfe-table">
        <colgroup>
          <col style={{ width: "22%" }} />
          <col style={{ width: "60%" }} />
          <col style={{ width: "18%" }} />
        </colgroup>
        <tbody>
          <tr>
            <td colSpan={2} className="danfe-cell" style={{ fontSize: "7px", lineHeight: 1.35 }}>
              RECEBEMOS DE <b>{emitente.razaoSocial}</b> OS PRODUTOS E/OU SERVIÇOS CONSTANTES DA NOTA FISCAL ELETRÔNICA
              INDICADA AO LADO. EMISSÃO: <b>{data.dataEmissao}</b> · VALOR TOTAL: <b>R$ {valor}</b> · DESTINATÁRIO:{" "}
              <b>{destinatario.razaoSocial}</b>{endereco ? ` - ${endereco}` : ""}
            </td>
            <td className="danfe-cell" rowSpan={2} style={{ textAlign: "center", verticalAlign: "middle" }}>
              <div className="danfe-bold" style={{ fontSize: "11px" }}>NF-e</div>
              <div className="danfe-bold" style={{ fontSize: "9px" }}>N° {data.numero.padStart(9, "0")}</div>
              <div style={{ fontSize: "8px" }}>SÉRIE {data.serie}</div>
            </td>
          </tr>
          <tr>
            <td className="danfe-cell" style={{ height: 30 }}>
              <div className="danfe-cell-label">DATA DE RECEBIMENTO</div>
            </td>
            <td className="danfe-cell" style={{ height: 30 }}>
              <div className="danfe-cell-label">IDENTIFICAÇÃO E ASSINATURA DO RECEBEDOR</div>
            </td>
          </tr>
        </tbody>
      </table>
      <div style={{ borderTop: "1px dashed #000", margin: "8px 0 8px" }} />
    </>
  );
}
