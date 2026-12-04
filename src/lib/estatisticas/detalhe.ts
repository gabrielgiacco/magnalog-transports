import { Prisma } from "@prisma/client";
import { concluida, consultar, diasEntre, naoArquivada, noIntervalo } from "./sql";
import { TEMPOS_DEF, type ChaveTempo } from "./tempos";
import { dataValida, type Intervalo } from "./periodo";
import { motivoValido, SEM_MOTIVO } from "../motivo-atraso";

// Detalhe de um numero das estatisticas: quais casos estao por tras dele.
// Usa o mesmo recorte do numero (TEMPOS_DEF, mesmo filtro do ranking), para a
// lista bater com a contagem mostrada.

export class ParametroInvalido extends Error {}

const LIMITE = 300;

/** Casos de uma barra do histograma de um tempo. A barra da ponta junta tudo alem dela. */
async function casosDoTempo(i: Intervalo, chave: string, diasTxt: string | null) {
  if (!Object.prototype.hasOwnProperty.call(TEMPOS_DEF, chave)) throw new ParametroInvalido("Tempo desconhecido");
  const t = TEMPOS_DEF[chave as ChaveTempo];
  const dias = Number(diasTxt);
  if (!Number.isInteger(dias) || dias < t.min || dias > t.max) throw new ParametroInvalido("Dias inválidos");

  const nf = t.porNf ? Prisma.sql`, n.numero AS nf, n."emitenteRazao" AS embarcador` : Prisma.empty;
  const linhas = await consultar(Prisma.sql`
    WITH d AS (
      SELECT e.id AS "entregaId", e.codigo, e."razaoSocial", e.cidade, e.uf,
        ${Prisma.raw(t.a)} AS de, ${Prisma.raw(t.b)} AS ate, ${diasEntre(t.a, t.b)} AS dias ${nf}
      ${t.de(i)})
    SELECT * FROM d
    WHERE dias IS NOT NULL AND least(greatest(dias, ${t.min}), ${t.max}) = ${dias}
    ORDER BY dias DESC, ate DESC
    LIMIT ${LIMITE + 1}`);
  return { tipo: "tempo", chave, porNf: t.porNf, mais: linhas.length > LIMITE, linhas: linhas.slice(0, LIMITE) };
}

/** Ocorrencias abertas no periodo em entregas do motorista (mesmo filtro do ranking). */
async function ocorrenciasDoMotorista(i: Intervalo, motoristaId: string | null) {
  if (!motoristaId || motoristaId.length > 40) throw new ParametroInvalido("Motorista inválido");
  const linhas = await consultar(Prisma.sql`
    SELECT o.id, o.tipo, o.descricao, o.resolvida, o.resolucao, o."createdAt" AS em,
      e.id AS "entregaId", e.codigo, e."razaoSocial", e.cidade, e.uf
    FROM "Ocorrencia" o JOIN "Entrega" e ON e.id = o."entregaId"
    WHERE ${noIntervalo(`o."createdAt"`, i)} AND e."motoristaId" = ${motoristaId}
    ORDER BY o."createdAt" DESC
    LIMIT ${LIMITE}`);
  return { tipo: "ocorrencias", linhas };
}

/**
 * Entregas concluidas fora do "no prazo", com o motivo do atraso e o mais que
 * foi registrado (ocorrencias, diaria, observacao). Por semana do grafico
 * semanal (atrasadas e sem agendamento, mesmo recorte dele) ou por motivo do
 * atraso (so atrasadas).
 */
async function atrasadas(i: Intervalo, semana: string | null, motivo: string | null) {
  if (semana !== null && !dataValida(semana)) throw new ParametroInvalido("Semana inválida");
  if (motivo !== null && motivo !== SEM_MOTIVO && !motivoValido(motivo)) throw new ParametroInvalido("Motivo inválido");
  const atraso = diasEntre(`e."dataAgendada"`, `e."dataEntrega"`);
  // Na semana entram tambem as sem agendamento (a parte cinza da barra)
  const quais = semana
    ? Prisma.sql`(${atraso} > 0 OR e."dataAgendada" IS NULL) AND date_trunc('week', e."dataEntrega"::date) = ${semana}::date`
    : Prisma.sql`${atraso} > 0`;
  const porMotivo = motivo === null ? Prisma.empty
    : motivo === SEM_MOTIVO ? Prisma.sql`AND e."motivoAtraso" IS NULL` : Prisma.sql`AND e."motivoAtraso" = ${motivo}`;
  const linhas = await consultar(Prisma.sql`
    SELECT e.id AS "entregaId", e.codigo, e."razaoSocial", e.cidade, e.uf,
      e."dataAgendada" AS de, e."dataEntrega" AS ate, ${atraso} AS dias,
      m.nome AS motorista, e.observacoes, e."motivoAtraso", e."motivoAtrasoTexto",
      CASE WHEN e."dataAgendada" IS NULL THEN 'SEM_AGENDA' ELSE 'ATRASADA' END AS situacao,
      (SELECT string_agg(o.tipo || coalesce(': ' || o.descricao, ''), ' | ' ORDER BY o."createdAt")
         FROM "Ocorrencia" o WHERE o."entregaId" = e.id) AS ocorrencias,
      (SELECT string_agg(d.motivo, ' | ') FROM "Diaria" d WHERE d."entregaId" = e.id AND d.motivo IS NOT NULL) AS diaria
    FROM "Entrega" e LEFT JOIN "Motorista" m ON m.id = e."motoristaId"
    WHERE ${concluida} AND ${noIntervalo(`e."dataEntrega"`, i)} AND ${naoArquivada}
      AND ${quais} ${porMotivo}
    ORDER BY situacao, dias DESC NULLS LAST, e."dataEntrega"
    LIMIT ${LIMITE}`);
  return { tipo: "atrasadas", linhas };
}

export async function detalhe(i: Intervalo, sp: URLSearchParams) {
  switch (sp.get("tipo")) {
    case "tempo": return casosDoTempo(i, sp.get("chave") ?? "", sp.get("dias"));
    case "ocorrencias": return ocorrenciasDoMotorista(i, sp.get("motoristaId"));
    case "atrasadas": return atrasadas(i, sp.get("semana"), sp.get("motivo"));
    default: throw new ParametroInvalido("Tipo de detalhe desconhecido");
  }
}
