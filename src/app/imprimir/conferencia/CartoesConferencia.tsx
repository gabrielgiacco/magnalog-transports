import type { LinhaConferencia } from "@/lib/nf-produtos";

// Paletes fisicos de uma linha: inteiros + 1 de ponta quando sobra caixa.
export const paletesInfo = (quantidade: number, qtdCaixasPalete: number | undefined) => {
  if (!qtdCaixasPalete || qtdCaixasPalete <= 0) {
    return { fisicos: 0, inteiros: 0, sobras: 0, ponta: 0, detalhe: "—" };
  }
  const inteiros = Math.floor(quantidade / qtdCaixasPalete);
  const sobras = quantidade % qtdCaixasPalete;
  const ponta = sobras > 0 ? 1 : 0;
  const fisicos = inteiros + ponta;
  let detalhe = "";
  if (inteiros > 0 && ponta > 0) detalhe = `${inteiros} int. + 1 ponta (${sobras} cx)`;
  else if (inteiros > 0) detalhe = `${inteiros} int.`;
  else if (ponta > 0) detalhe = `1 ponta (${sobras} cx)`;
  return { fisicos, inteiros, sobras, ponta, detalhe };
};

// Ficha no celular: a tabela A4 de 8 colunas fica ilegivel em tela estreita,
// entao cada produto vira um cartao com os numeros grandes. So na TELA
// pequena; a impressao continua usando a tabela.
export const ESTILO_CELULAR = `
  .cartoes { display: none; }
  .cartao { border: 1px solid #cbd5e1; border-radius: 10px; padding: 10px 12px; margin-bottom: 8px; background: #fff; }
  .cartao-desc { font-size: 14px; font-weight: 700; color: #0f172a; line-height: 1.3; }
  .cartao-ref { font-size: 11px; color: #64748b; font-family: monospace; margin-top: 2px; }
  .cartao-nums { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-top: 8px; }
  .cartao-num { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 6px 4px; text-align: center; }
  .cartao-num .val { display: block; font-size: 20px; font-weight: 700; color: #0f172a; font-family: monospace; }
  .cartao-num .lbl { display: block; font-size: 9px; text-transform: uppercase; color: #64748b; }
  .cartao-num .det { display: block; font-size: 10px; color: #475569; margin-top: 2px; }
  .cartao-num.sem-norma { background: #fef3c7; border-color: #fde68a; }
  .cartao-num.sem-norma .val { font-size: 13px; color: #b45309; padding: 4px 0; }

  @media screen and (max-width: 700px) {
    body { padding: 12px; }
    .btn-print-wrap { position: static; text-align: right; margin-bottom: 8px; }
    .btn-print { padding: 6px 12px; font-size: 11px; }
    .header-container { flex-direction: column; gap: 6px; padding-bottom: 10px; margin-bottom: 12px; }
    .title-area h1 { font-size: 16px; }
    .title-area p.recebido-de { font-size: 13px; }
    .meta-carga { text-align: left; }
    .kpis-print { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; margin-bottom: 12px; }
    .kpi-print-val { font-size: 22px; }
    .grupo-secao { margin-top: 18px; }
    .grupo-title { font-size: 14px; }
    .grupo-meta { font-size: 12px; gap: 4px 14px; }
    .grupo-secao table { display: none; }
    .cartoes { display: block; }
    .signature-area { display: none; }
  }
  @media print { .cartoes { display: none !important; } }
`;

export function CartoesConferencia({ linhas }: { linhas: LinhaConferencia[] }) {
  return (
    <div className="cartoes">
      {linhas.map((linha, i) => {
        const info = linha.norma ? paletesInfo(linha.quantidade, linha.norma.quantidadeCaixasPalete) : null;
        return (
          <div key={i} className="cartao">
            <div className="cartao-desc">{linha.descricao || "—"}</div>
            <div className="cartao-ref">NF {linha.nfNumeros.join(", ")} · Cód {linha.codigo}</div>
            <div className="cartao-nums">
              <div className="cartao-num">
                <span className="val">{linha.quantidade}</span>
                <span className="lbl">Caixas</span>
              </div>
              {linha.norma ? (
                <div className="cartao-num">
                  <span className="val">{linha.norma.lastro}×{linha.norma.altura}</span>
                  <span className="lbl">Norma · {linha.norma.quantidadeCaixasPalete}/pal</span>
                </div>
              ) : (
                <div className="cartao-num sem-norma">
                  <span className="val">SEM NORMA</span>
                  <span className="lbl">Norma</span>
                </div>
              )}
              <div className="cartao-num">
                <span className="val">{info ? info.fisicos : "—"}</span>
                <span className="lbl">Paletes</span>
                {info && info.detalhe !== "—" && <span className="det">{info.detalhe}</span>}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
