# Dados de chegada da carga (quem deixou a NF na Magnalog)

Aprovado em 2026-11-27.

## Objetivo
Registrar, na importacao de XML, a transportadora, motorista, CPF e placa de
quem trouxe a carga ate a Magnalog; reaproveitar esses dados na Declaracao de
Recebimento, mostra-los na entrega e na ficha de conferencia.

## Decisoes
- Gravado **por NF** (`NotaFiscal`), nao por entrega: a declaracao aceita NF
  solta e a ficha e gerada por lista de NFs; agrupar NF nova numa entrega nao
  sobrescreve o caminhao anterior.
- Campos opcionais, mesmos nomes da `Avaria`: `transportadoraChegada`,
  `motoristaChegada`, `motoristaCpfChegada`, `placaChegada`.
- Declaracao puxa **so a chegada** (primeira NF que tiver dados). Sai o
  preenchimento com motorista/placa da Magnalog e o da transportadora com o
  emitente do XML.

## Pecas
1. `prisma/schema.prisma` — 4 colunas em `NotaFiscal` (aditivo, via `db push`).
2. Importar XML (`importacao/page.tsx` + `api/importacao`) — card "Quem trouxe
   a carga"; valores valem para todos os XMLs do envio.
3. Declaracao (`avarias/page.tsx` + `api/declaracao/parse-xml`) — preenche a
   etapa 3 a partir das NFs.
4. Entrega (`entregas/[id]/RecebimentoCard.tsx`) — card com os dados, agrupado
   por caminhao.
5. Ficha (`imprimir/conferencia`) — linha "Recebido de" e nome do motorista na
   assinatura.

## Fora do escopo
Editar depois na entrega; Consulta DANFE e Sincronizar nao gravam chegada.

## Verificacao
tsc (linha de base 6 erros), lint 0 erros, teste real no localhost.
