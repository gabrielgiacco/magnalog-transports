# Importação automática de normas de paletização + confirmação de altura

Data: 2026-12-02 · Status: aprovado em conversa, aguardando revisão desta spec

## Problema

Hoje, para cada carga com itens "Sem norma", o dono abre a planilha de norma
do fornecedor e cruza à mão com os itens da NF para preencher lastro ×
camadas × total. Além disso, alguns destinatários (ex.: Raia) têm limite
físico de altura do palete (ex.: 1,5 m); a norma deles depende da altura real
da caixa empilhada, que só o conferente consegue medir na doca.

## Vocabulário desta feature

- **Cliente** = destinatário da carga (Raia, Pague Menos, JC Dist), o mesmo
  `NormaPaletizacao.clienteCnpj` que já existe. **Fornecedor** = emitente da NF.
- **Altura da norma** = número de **camadas**, nunca centímetros.
- **Código** = sempre o código do produto da NF (XML). O código da planilha
  (CODFAB) só serve para casar; nunca é gravado como código do produto.

## Decisões tomadas

1. **Modelo A:** `NormaPaletizacao` continua sendo a norma final por
   cliente + fornecedor + código. A ficha de conferência e a aba Paletização
   seguem lendo dela sem mudança. Nada de tabela paralela de "norma do cliente".
2. **Abrangência do import:** a planilha é casada com **todos os produtos já
   vistos daquele fornecedor** (`ProdutoCatalogo`). A norma base fica no
   produto e serve às próximas cargas. A carga é opcional e só filtra a revisão.
3. **Filiais:** regra por cliente vale pela **raiz do CNPJ** (8 dígitos).
   Norma é por CNPJ completo; no import o dono escolhe para quais CNPJs da
   mesma raiz a norma vai (padrão: só o selecionado), e existe a ação
   "Copiar normas para outra filial" para fazer isso depois.
4. **Confirmação do conferente** grava só no CNPJ da carga conferida.
5. **Uma norma com origem CONFIRMADA nunca é sobrescrita por import nem por
   cópia.** Só o admin, na tela de revisão, corrige.

## Modelo de dados

Todas as mudanças são aditivas (colunas opcionais, tabelas e valores de enum
novos). Aplicação com `prisma db push` depois de conferir o `migrate diff`
sem `DROP`.

### `ProdutoCatalogo` (+) — cadastro do produto (fornecedor + código da NF)

| Campo | Tipo | Observação |
|---|---|---|
| `normaLastro`, `normaCamadas`, `normaTotal` | `Int?` | norma base da planilha, sem ajuste de cliente |
| `normaFonte` | `String?` | `CODIGO` ou `DESCRICAO` |
| `normaDescricaoPlanilha` | `String?` | descrição da linha da planilha que casou |
| `normaAtualizadaEm` | `DateTime?` | |
| `caixaAlturaCm`, `caixaLarguraCm`, `caixaComprimentoCm` | `Float?` | dimensões vindas da planilha; nenhuma é assumida como "a de cima" |
| `alturaEmpilhadaCm` | `Float?` | altura que a caixa ocupa no palete; **só humano preenche** |
| `alturaOrigem` | enum `OrigemAlturaCaixa?` | `MEDIDO_CONFERENTE` ou `ADMIN` |
| `alturaConfirmadaPor`, `alturaConfirmadaEm` | `String?`, `DateTime?` | |

Produto da planilha que casou mas ainda não está no catálogo não existe por
definição: o catálogo é o conjunto de produtos vistos em NF, e é contra ele
que se casa.

### `NormaPaletizacao` (+)

| Campo | Tipo | Observação |
|---|---|---|
| `origem` | enum `OrigemNorma` `@default(MANUAL)` | `MANUAL`, `PLANILHA_CODIGO`, `PLANILHA_DESCRICAO`, `CALCULADA_ALTURA`, `CONFIRMADA`. As 467 normas atuais ficam `MANUAL`. |
| `confirmadaPor`, `confirmadaEm` | `String?`, `DateTime?` | conferente que montou o palete |
| `fotoAnexoId` | `String?` | `AnexoEntrega` com a foto do palete |
| `entregaConfirmacaoId` | `String?` | carga em que foi confirmada |
| `alturaCaixaMedidaCm` | `Float?` | medida informada na confirmação |
| `revisadaPor`, `revisadaEm` | `String?`, `DateTime?` | aprovação/correção do admin |

### `RegraPaletizacaoCliente` (nova)

| Campo | Tipo |
|---|---|
| `id` | `String @id @default(cuid())` |
| `clienteCnpjRaiz` | `String` (8 dígitos) |
| `clienteNome` | `String?` |
| `fornecedorCnpj` | `String @default("")` — `""` = todos os fornecedores |
| `tipo` | enum `TipoRegraPalete`: `NENHUMA`, `ALTURA_MENOS_N`, `ALTURA_MAX_CM` |
| `n` | `Int?` (para `ALTURA_MENOS_N`) |
| `alturaMaxCm` | `Int?` (para `ALTURA_MAX_CM`) |
| `createdAt`, `updatedAt` | |

`@@unique([clienteCnpjRaiz, fornecedorCnpj])`. Na resolução, a regra do
fornecedor específico vence a regra geral (`""`) do mesmo cliente. Sem regra
= `NENHUMA`.

### `MapeamentoPlanilhaFornecedor` (nova)

| Campo | Tipo |
|---|---|
| `fornecedorCnpj` | `String` |
| `assinatura` | `String` — cabeçalhos normalizados unidos por `|` |
| `nome` | `String?` — rótulo livre ("Unicharm 2026") |
| `linhaCabecalho` | `Int` |
| `colunas` | `Json` — `{codigo?, descricao, lastro?, camadas?, total?, caixaAltura?, caixaLargura?, caixaComprimento?}` com o índice de cada coluna |

`@@unique([fornecedorCnpj, assinatura])`. Vários layouts por fornecedor; um
upload com cabeçalho já conhecido aplica o mapeamento sozinho.

### Outros

- `ConfiguracaoEmpresa.alturaPaleteVazioCm Int @default(15)` (PBR).
- `TipoEventoAuditoria` (+) `NORMA_IMPORTADA`, `NORMA_CONFIRMADA`, `NORMA_COPIADA`.
- `TipoAnexo` (+) `PALETE_ALTURA`.

## Serviço de casamento e cálculo — `src/lib/paletizacao/`

Funções puras, sem Prisma, cobertas por teste unitário.

### `descricao.ts`

- `normalizarDescricao(s)`: maiúsculas, sem acento, `&amp;` → `&`, remove
  `PEFC`, `IMP`, `PC` como palavras soltas, pontuação vira espaço, colapsa
  espaços.
- `extrairTamanho(s)`: token de tamanho de fralda — letra(s) + nº de unidades
  (`RN20`, `P46`, `M34`, `G28`, `XG24`, `XXG44`, `G/EG32`). Aceita espaço
  entre letra e número (`XG 24` → `XG24`). Sem token → `null`.
- A linha comercial (DN, SP, CR, HP, JB, GG, RG, DIA&NOITE, Jumbo, Super
  Proteção…) é ignorada: só o token de tamanho importa.

### `planilha.ts`

- `validarNorma({lastro, camadas, total})`:
  - `lastro × camadas === total` → ok.
  - Senão, se algum outro arranjo dos três números fecha (o total é o
    produto dos outros dois), reordena, mantendo entre lastro e camadas a
    ordem em que vieram nas colunas, e marca `corrigida: true`.
  - Lastro e camadas invertidos entre si não são detectáveis pela
    multiplicação; ficam como vieram.
  - Nada fecha → `invalida: true` (vai para Revisar).
- Linha só com total: busca lastro × camadas em outra aba/planilha do mesmo
  fornecedor pelo mesmo token de tamanho cujo produto dê o total. Não achou →
  Revisar.

### `casar.ts`

Para cada produto do catálogo do fornecedor:

1. **Código:** `CODFAB === código da NF` → fonte `CODIGO`, confiança `ALTA`.
2. **Tamanho:** mesmo token de tamanho:
   - 1 candidato, ou vários candidatos todos com a mesma norma → fonte
     `DESCRICAO`, confiança `MEDIA`;
   - candidatos com normas diferentes, ou nenhum → confiança `BAIXA`.
3. Produto sem token de tamanho e sem código igual → `BAIXA`, sem norma.

### `regras.ts` — `resolverNorma()`

Entrada: norma base do produto, regra do cliente, norma existente do cliente
(com origem), `alturaEmpilhadaCm`, `alturaPaleteVazioCm`.

Prioridade:

1. Norma existente com origem `CONFIRMADA` → usa ela, fonte `confirmada`.
2. Regra `ALTURA_MAX_CM` com `alturaEmpilhadaCm` preenchida →
   `camadasMax = floor((alturaMaxCm − alturaPaleteVazioCm) / alturaEmpilhadaCm)`,
   `camadas = min(camadasBase, camadasMax)`, `total = lastro × camadas`,
   fonte `calculada`.
3. Regra `ALTURA_MAX_CM` sem `alturaEmpilhadaCm` → status `PENDENTE_CONFIRMACAO`,
   sem número.
4. `ALTURA_MENOS_N` → `camadas = camadasBase − n`; `NENHUMA` → base cheia.
5. Sem norma base → `SEM_NORMA`.

### Testes

`tests/paletizacao/*.test.ts`, rodando com `node --import tsx --test`
(Node 22 + `tsx`, já instalados) pelo script novo `npm test`. Casos
obrigatórios:

- match por código;
- match por tamanho ignorando linha comercial;
- validação total = lastro × camadas com colunas trocadas;
- `ALTURA_MENOS_N`;
- `ALTURA_MAX_CM` com norma confirmada (vence), com altura empilhada
  (calcula) e sem dado (pendente);
- limite 150, palete 15, caixa 26 cm → 5 camadas; caixa 36 cm → 3 camadas.

## Endpoints

A planilha `.xlsx` é lida **no navegador** com a lib `xlsx` (já instalada); o
servidor recebe só as linhas. Evita o limite de corpo da Vercel.

| Rota | Quem | O que faz |
|---|---|---|
| `GET /api/normas-paletizacao/mapeamentos?fornecedor=` | interno | mapeamentos salvos do fornecedor |
| `POST /api/normas-paletizacao/importacao/previa` | admin/operacional | linhas + mapeamento + fornecedor + cliente + CNPJs alvo + carga? → linhas de revisão. **Não grava.** |
| `POST /api/normas-paletizacao/importacao/confirmar` | admin/operacional | grava as linhas marcadas: base no `ProdutoCatalogo`, norma final em `NormaPaletizacao` para cada CNPJ alvo (pula `CONFIRMADA`), salva o mapeamento, `AuditLog NORMA_IMPORTADA` com as contagens |
| `POST /api/normas-paletizacao/copiar` | admin/operacional | copia normas de um CNPJ para outro (opcional: só um fornecedor), pula `CONFIRMADA` no destino, `AuditLog NORMA_COPIADA` |
| `GET/PUT/DELETE /api/normas-paletizacao/regras` | admin | regras por cliente |
| `POST /api/normas-paletizacao/confirmar-altura` | conferente+ | `{entregaId, fornecedorCnpj, codigo, lastro, camadas, alturaCaixaCm?, fotoAnexoId}` → norma `CONFIRMADA` do CNPJ da carga; se veio altura, grava `alturaEmpilhadaCm` (`MEDIDO_CONFERENTE`); `AuditLog NORMA_CONFIRMADA` com antes/depois. Entra na lista de gravação do conferente no `middleware.ts`. |
| `GET/PATCH /api/normas-paletizacao/confirmadas` | admin | lista com foto e filtros; aprovar (`revisadaPor/Em`) ou corrigir valores |

A foto sobe antes pela rota de anexos da entrega que já existe
(`/api/entregas/[id]/anexos`, tipo `PALETE_ALTURA`), e o id volta para a
confirmação.

## Telas

Todas em arquivos novos (a página de normas atual já tem 986 linhas).

1. **Importar normas** (`/configuracoes/normas/importar`), assistente:
   1. Fornecedor + cliente; checkboxes com os outros CNPJs da mesma raiz que
      já receberam carga (padrão: só o selecionado); carga opcional.
   2. Uma ou mais planilhas.
   3. Mapear colunas — só quando a assinatura do cabeçalho é nova.
   4. Revisão: código NF · descrição · descrição casada na planilha · lastro ·
      camadas · total · fonte · confiança · status. Vermelho "Revisar" para
      confiança baixa, total ≠ lastro × camadas, e `ALTURA_MAX_CM` sem norma
      confirmada nem altura empilhada ("Pendente de confirmação do
      conferente"). Edição na linha; `ALTA` vem marcada, `BAIXA` desmarcada.
      Só grava no OK. Com carga escolhida, a revisão abre filtrada nos itens
      dela, com opção de ver todos.
   5. Resumo: itens que ficaram "Sem norma" ou "Pendente de confirmação".

   Entra pelo botão na página de normas e pela aba Paletização da entrega
   quando há "Sem norma" (já preenchido com fornecedor, cliente e carga).
2. **Aba Paletização da entrega**: selo "Confirmar altura" em item de cliente
   `ALTURA_MAX_CM` sem norma confirmada. Modal para celular: camadas que
   couberam até a faixa, lastro, altura de uma caixa (opcional), foto
   obrigatória. Depois de salvo, o selo some e a norma passa a valer para as
   próximas cargas daquele SKU nesse CNPJ.
3. **Normas confirmadas** (`/configuracoes/normas/confirmadas`, admin): lista
   com miniatura da foto, filtros por cliente/fornecedor/status (aguardando
   revisão, aprovada), aprovar ou corrigir.
4. **Regras por cliente e cópia entre filiais**: seção nova na página de
   normas (componentes em arquivo próprio).

## Erros e bordas

- Planilha sem as colunas mínimas mapeadas (descrição + total, ou lastro +
  camadas) → o passo 3 não deixa avançar.
- Duas planilhas com o mesmo produto e normas diferentes → a linha vai para
  Revisar mostrando as duas.
- Import que tentaria mexer em norma `CONFIRMADA` → linha aparece como
  "Confirmada pelo conferente — mantida" e não é gravada.
- Confirmação sem foto → 400.
- `alturaEmpilhadaCm` menor ou igual a 0, ou maior que o limite → recusado.

## Fora do escopo

- Ler PDF de norma.
- Calcular orientação da caixa automaticamente.
- Mudar a ficha de conferência ou a aba Paletização além do selo e do modal.

## Ordem de entrega

Cada fase passa por teste no localhost antes do push; o `db push` em produção
é autorizado à parte, com o SQL mostrado antes.

1. Schema + serviço `src/lib/paletizacao/` + testes.
2. Import (assistente) + tela de revisão + regras + cópia entre filiais.
3. Confirmação do conferente com foto + tela de normas confirmadas.
