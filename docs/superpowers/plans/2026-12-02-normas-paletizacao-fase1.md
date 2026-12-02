# Normas de paletização — Fase 1 (schema + serviço + testes) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Criar o schema da feature e o serviço puro que casa a planilha do fornecedor com os produtos da NF e resolve a norma final por cliente, com testes unitários.

**Architecture:** Quatro módulos puros em `src/lib/paletizacao/` (sem Prisma): `descricao` (normaliza e extrai tamanho), `planilha` (lê linhas mapeadas e valida lastro × camadas = total), `regras` (escolhe a regra do cliente e resolve a norma final), `casar` (casa produtos com linhas da planilha). Fases 2 e 3 (telas e endpoints) consomem só estas funções.

**Tech Stack:** TypeScript, Prisma 5 (PostgreSQL/Neon), testes com `node:test` + `tsx` (já instalado), Node 22.

Spec: `docs/superpowers/specs/2026-12-02-importacao-normas-paletizacao-design.md`.

## Global Constraints

- Mudança de schema só aditiva; aplicar com `npx prisma db push` **depois** de mostrar `npx prisma migrate diff --from-url "$DATABASE_URL" --to-schema-datamodel prisma/schema.prisma --script` sem `DROP` e o dono autorizar. Nunca `prisma migrate dev`.
- `tsconfig` tem `target: es5`: não iterar `Set`/`Map` com `for..of` nem spread; usar `Array.from`/`forEach`.
- Arquivo novo com no máximo 350 linhas.
- `npx tsc --noEmit` deve continuar com exatamente os 6 erros da linha de base; `npm run lint:quality` com 0 erros.
- Comentários em português; mensagem de commit em português sem acento, terminando com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Código do produto gravado é sempre o da NF; código da planilha só casa.
- "Altura" da norma = camadas, nunca cm.

## Arquivos

| Arquivo | Responsabilidade |
|---|---|
| `prisma/schema.prisma` (modificar) | campos novos em `ProdutoCatalogo`, `NormaPaletizacao`, `ConfiguracaoEmpresa`; modelos `RegraPaletizacaoCliente`, `MapeamentoPlanilhaFornecedor`; enums |
| `package.json` (modificar) | script `test` |
| `src/lib/paletizacao/descricao.ts` | `normalizarDescricao`, `extrairTamanho` |
| `src/lib/paletizacao/planilha.ts` | `inteiroPositivo`, `decimalPositivo`, `validarNorma`, `lerLinhas`, `assinaturaCabecalho`, `prepararNormas`, `normaValida` |
| `src/lib/paletizacao/regras.ts` | `raizCnpj`, `escolherRegra`, `camadasPorAltura`, `resolverNorma` |
| `src/lib/paletizacao/casar.ts` | `normalizarCodigo`, `casarProdutos` |
| `tests/paletizacao/*.test.ts` | um arquivo de teste por módulo |

---

### Task 1: Schema

**Files:** Modify `prisma/schema.prisma`

- [ ] **Step 1:** Em `enum TipoEventoAuditoria`, antes de `OUTRO`, adicionar `NORMA_IMPORTADA`, `NORMA_CONFIRMADA`, `NORMA_COPIADA`. Em `enum TipoAnexo`, antes de `OUTRO`, adicionar `PALETE_ALTURA`.
- [ ] **Step 2:** Em `model ProdutoCatalogo`, antes de `@@unique`, adicionar:

```prisma
  // Norma base da planilha do fornecedor (sem ajuste de cliente)
  normaLastro            Int?
  normaCamadas           Int?
  normaTotal             Int?
  normaFonte             String?   // CODIGO | DESCRICAO
  normaDescricaoPlanilha String?
  normaAtualizadaEm      DateTime?

  // Dimensoes da caixa vindas da planilha. Nenhuma e assumida como a de cima.
  caixaAlturaCm      Float?
  caixaLarguraCm     Float?
  caixaComprimentoCm Float?

  // Altura que a caixa ocupa no palete. So humano preenche: a orientacao varia.
  alturaEmpilhadaCm   Float?
  alturaOrigem        OrigemAlturaCaixa?
  alturaConfirmadaPor String?
  alturaConfirmadaEm  DateTime?
```

- [ ] **Step 3:** Em `model NormaPaletizacao`, antes de `createdAt`, adicionar:

```prisma
  origem               OrigemNorma @default(MANUAL)
  confirmadaPor        String?   // conferente que montou o palete
  confirmadaEm         DateTime?
  fotoAnexoId          String?   // AnexoEntrega com a foto do palete
  entregaConfirmacaoId String?
  alturaCaixaMedidaCm  Float?
  revisadaPor          String?   // admin que aprovou/corrigiu
  revisadaEm           DateTime?
```

- [ ] **Step 4:** Em `model ConfiguracaoEmpresa`, antes de `atualizadoEm`: `alturaPaleteVazioCm Int @default(15) // PBR`.
- [ ] **Step 5:** Logo depois de `model NormaPaletizacao`, adicionar:

```prisma
enum OrigemNorma {
  MANUAL
  PLANILHA_CODIGO
  PLANILHA_DESCRICAO
  CALCULADA_ALTURA
  CONFIRMADA
}

enum OrigemAlturaCaixa {
  MEDIDO_CONFERENTE
  ADMIN
}

enum TipoRegraPalete {
  NENHUMA
  ALTURA_MENOS_N
  ALTURA_MAX_CM
}

// Ajuste da norma por cliente (destinatario). Vale pela raiz do CNPJ, ou seja,
// para todas as filiais. fornecedorCnpj "" = todos os fornecedores; a regra de
// um fornecedor especifico vence a geral.
model RegraPaletizacaoCliente {
  id              String          @id @default(cuid())
  clienteCnpjRaiz String
  clienteNome     String?
  fornecedorCnpj  String          @default("")
  tipo            TipoRegraPalete
  n               Int?
  alturaMaxCm     Int?
  createdAt       DateTime        @default(now())
  updatedAt       DateTime        @updatedAt

  @@unique([clienteCnpjRaiz, fornecedorCnpj])
}

// Layout de planilha de norma de um fornecedor. A assinatura (cabecalhos
// normalizados) reconhece o layout no proximo upload.
model MapeamentoPlanilhaFornecedor {
  id             String   @id @default(cuid())
  fornecedorCnpj String
  assinatura     String
  nome           String?
  linhaCabecalho Int
  colunas        Json
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt

  @@unique([fornecedorCnpj, assinatura])
}
```

- [ ] **Step 6:** `npx prisma validate` → "The schema at prisma/schema.prisma is valid".
- [ ] **Step 7:** `npx prisma migrate diff --from-url "$DATABASE_URL" --to-schema-datamodel prisma/schema.prisma --script` → conferir que não há `DROP`. **Mostrar ao dono e esperar autorização.**
- [ ] **Step 8:** Com autorização: parar o dev server da porta 3000, `npx prisma db push`, `npx prisma generate`.
- [ ] **Step 9:** Commit `Normas: schema da importacao automatica e confirmacao de altura`.

### Task 2: `descricao.ts`

**Files:** Create `src/lib/paletizacao/descricao.ts`, `tests/paletizacao/descricao.test.ts`; Modify `package.json` (script `"test": "node --import tsx --test tests/**/*.test.ts"`).

**Interfaces — Produces:** `normalizarDescricao(texto: string | null | undefined): string`, `extrairTamanho(texto: string | null | undefined): string | null`.

- [ ] **Step 1: teste**

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizarDescricao, extrairTamanho } from "../../src/lib/paletizacao/descricao";

test("normaliza acento, &amp;, ruido e pontuacao", () => {
  assert.equal(normalizarDescricao("Fralda Mônica  PEFC dia&amp;noite, M34 imp."), "FRALDA MONICA DIA&NOITE M34");
});

test("extrai o token de tamanho", () => {
  assert.equal(extrairTamanho("FRALDA BABYSEC DN XG 24"), "XG24");
  assert.equal(extrairTamanho("FRALDA SP XXG44"), "XXG44");
  assert.equal(extrairTamanho("FRALDA PREMIUM G/EG 32UN"), "G/EG32");
  assert.equal(extrairTamanho("FRALDA JUMBO M68"), "M68");
  assert.equal(extrairTamanho("FRALDA RN 20 UN"), "RN20");
  assert.equal(extrairTamanho("PAPEL TOALHA 2X1000"), null);
  assert.equal(extrairTamanho("CAIXA P 8X1"), null);
});

test("linha comercial nao muda o tamanho", () => {
  assert.equal(extrairTamanho("FRALDA MAMYPOKO DN M34"), extrairTamanho("FRALDA MAMYPOKO SUPER PROTEÇÃO M 34 UN"));
});
```

- [ ] **Step 2:** `npm test` → FAIL (módulo não existe).
- [ ] **Step 3: implementação**

```ts
// Normaliza descricao de produto e extrai o tamanho da fralda. O tamanho
// (M34, XG24, G/EG32...) e o que define a paletizacao: a linha comercial
// (DN, SP, Jumbo, Dia&Noite...) e so nome e nao muda a norma.

const RUIDO = new Set(["PEFC", "IMP", "PC"]);

export function normalizarDescricao(texto: string | null | undefined): string {
  return String(texto ?? "")
    .replace(/&amp;/gi, "&")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9&/]+/g, " ")
    .split(" ")
    .filter((p) => p && !RUIDO.has(p))
    .join(" ");
}

// Mais longos primeiro, senao "XXG44" seria lido como "G44". O numero precisa
// terminar a palavra (ou vir seguido de UN), para "P 8X1" nao virar tamanho.
const TAMANHO = /(?:^| )(G\/EG|XXXG|XXG|XG|EG|RN|PP|P|M|G) ?(\d{1,3})(?:UN|U)?(?= |$)/;

export function extrairTamanho(texto: string | null | undefined): string | null {
  const m = normalizarDescricao(texto).match(TAMANHO);
  return m ? `${m[1]}${m[2]}` : null;
}
```

- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** commit `Normas: normalizacao de descricao e extracao do tamanho da fralda`.

### Task 3: `regras.ts`

**Files:** Create `src/lib/paletizacao/regras.ts`, `tests/paletizacao/regras.test.ts`.

**Interfaces — Produces:**
- `type NumerosNorma = { lastro: number; camadas: number; total: number }`
- `type TipoRegra = "NENHUMA" | "ALTURA_MENOS_N" | "ALTURA_MAX_CM"`
- `type Regra = { tipo: TipoRegra; n?: number | null; alturaMaxCm?: number | null }`
- `type RegraCadastrada = Regra & { clienteCnpjRaiz: string; fornecedorCnpj: string }`
- `raizCnpj(cnpj: string | null | undefined): string`
- `escolherRegra(regras: RegraCadastrada[], clienteCnpj: string, fornecedorCnpj: string): Regra | null`
- `camadasPorAltura(alturaMaxCm: number, alturaPaleteVazioCm: number, alturaEmpilhadaCm: number): number`
- `type EntradaResolver = { base: NumerosNorma | null; regra: Regra | null; existente: (NumerosNorma & { origem: string }) | null; alturaEmpilhadaCm: number | null; alturaPaleteVazioCm: number }`
- `type NormaResolvida = (NumerosNorma & { status: "OK"; fonte: "CONFIRMADA" | "CALCULADA" | "BASE"; motivo: null }) | { status: "PENDENTE_CONFIRMACAO" | "SEM_NORMA"; fonte: null; motivo: string }`
- `resolverNorma(e: EntradaResolver): NormaResolvida`

- [ ] **Step 1: teste**

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { camadasPorAltura, escolherRegra, resolverNorma, raizCnpj } from "../../src/lib/paletizacao/regras";

const base = { lastro: 10, camadas: 7, total: 70 };
const raia = { tipo: "ALTURA_MAX_CM" as const, alturaMaxCm: 150 };
const entrada = { base, regra: null, existente: null, alturaEmpilhadaCm: null, alturaPaleteVazioCm: 15 };

test("exemplo numerico: limite 150, palete 15", () => {
  assert.equal(camadasPorAltura(150, 15, 26), 5);
  assert.equal(camadasPorAltura(150, 15, 36), 3);
});

test("NENHUMA: norma cheia da planilha", () => {
  assert.deepEqual(resolverNorma(entrada), { status: "OK", fonte: "BASE", lastro: 10, camadas: 7, total: 70, motivo: null });
});

test("ALTURA_MENOS_N tira N camadas", () => {
  const r = resolverNorma({ ...entrada, regra: { tipo: "ALTURA_MENOS_N", n: 1 } });
  assert.deepEqual(r, { status: "OK", fonte: "BASE", lastro: 10, camadas: 6, total: 60, motivo: null });
});

test("ALTURA_MAX_CM com norma confirmada: confirmada vence tudo", () => {
  const r = resolverNorma({ ...entrada, regra: raia, alturaEmpilhadaCm: 26, existente: { lastro: 8, camadas: 4, total: 32, origem: "CONFIRMADA" } });
  assert.deepEqual(r, { status: "OK", fonte: "CONFIRMADA", lastro: 8, camadas: 4, total: 32, motivo: null });
});

test("ALTURA_MAX_CM com altura empilhada: calcula", () => {
  assert.deepEqual(resolverNorma({ ...entrada, regra: raia, alturaEmpilhadaCm: 26 }),
    { status: "OK", fonte: "CALCULADA", lastro: 10, camadas: 5, total: 50, motivo: null });
  assert.deepEqual(resolverNorma({ ...entrada, regra: raia, alturaEmpilhadaCm: 36 }),
    { status: "OK", fonte: "CALCULADA", lastro: 10, camadas: 3, total: 30, motivo: null });
});

test("ALTURA_MAX_CM nunca passa das camadas da norma base", () => {
  const r = resolverNorma({ ...entrada, base: { lastro: 10, camadas: 4, total: 40 }, regra: raia, alturaEmpilhadaCm: 26 });
  assert.equal(r.status === "OK" && r.camadas, 4);
});

test("ALTURA_MAX_CM sem altura empilhada fica pendente", () => {
  const r = resolverNorma({ ...entrada, regra: raia });
  assert.equal(r.status, "PENDENTE_CONFIRMACAO");
  assert.equal(r.fonte, null);
});

test("norma existente que nao e confirmada nao vence", () => {
  const r = resolverNorma({ ...entrada, existente: { lastro: 1, camadas: 1, total: 1, origem: "MANUAL" } });
  assert.equal(r.status === "OK" && r.total, 70);
});

test("sem norma base e sem regra de altura: SEM_NORMA", () => {
  assert.equal(resolverNorma({ ...entrada, base: null }).status, "SEM_NORMA");
});

test("regra do fornecedor vence a geral e vale pela raiz do CNPJ", () => {
  const regras = [
    { clienteCnpjRaiz: "06626253", fornecedorCnpj: "", tipo: "NENHUMA" as const },
    { clienteCnpjRaiz: "06626253", fornecedorCnpj: "11222333000144", tipo: "ALTURA_MENOS_N" as const, n: 1 },
  ];
  assert.equal(raizCnpj("06.626.253/0579-35"), "06626253");
  assert.equal(escolherRegra(regras, "06626253057935", "11.222.333/0001-44")?.tipo, "ALTURA_MENOS_N");
  assert.equal(escolherRegra(regras, "06626253000199", "99999999000199")?.tipo, "NENHUMA");
  assert.equal(escolherRegra(regras, "12345678000199", "11222333000144"), null);
});
```

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3: implementação**

```ts
// Regra do cliente (destinatario) sobre a norma base do produto e a ordem de
// prioridade da norma final: confirmada > calculada pela altura > base com
// ajuste > pendente. Nunca inventa numero.

export type NumerosNorma = { lastro: number; camadas: number; total: number };
export type TipoRegra = "NENHUMA" | "ALTURA_MENOS_N" | "ALTURA_MAX_CM";
export type Regra = { tipo: TipoRegra; n?: number | null; alturaMaxCm?: number | null };
export type RegraCadastrada = Regra & { clienteCnpjRaiz: string; fornecedorCnpj: string };

export type EntradaResolver = {
  base: NumerosNorma | null;
  regra: Regra | null;
  existente: (NumerosNorma & { origem: string }) | null;
  alturaEmpilhadaCm: number | null;
  alturaPaleteVazioCm: number;
};

export type NormaResolvida =
  | (NumerosNorma & { status: "OK"; fonte: "CONFIRMADA" | "CALCULADA" | "BASE"; motivo: null })
  | { status: "PENDENTE_CONFIRMACAO" | "SEM_NORMA"; fonte: null; motivo: string };

const soDigitos = (v: string | null | undefined) => String(v ?? "").replace(/\D/g, "");

export function raizCnpj(cnpj: string | null | undefined): string {
  return soDigitos(cnpj).slice(0, 8);
}

/** Regra do fornecedor especifico vence a regra geral ("") do mesmo cliente. */
export function escolherRegra(regras: RegraCadastrada[], clienteCnpj: string, fornecedorCnpj: string): Regra | null {
  const raiz = raizCnpj(clienteCnpj);
  const fornecedor = soDigitos(fornecedorCnpj);
  const doCliente = regras.filter((r) => r.clienteCnpjRaiz === raiz);
  return doCliente.find((r) => r.fornecedorCnpj === fornecedor) ?? doCliente.find((r) => r.fornecedorCnpj === "") ?? null;
}

/** Quantas camadas cabem ate o limite. O epsilon evita 4,9999 virar 4. */
export function camadasPorAltura(alturaMaxCm: number, alturaPaleteVazioCm: number, alturaEmpilhadaCm: number): number {
  return Math.floor((alturaMaxCm - alturaPaleteVazioCm) / alturaEmpilhadaCm + 1e-9);
}

const ok = (fonte: "CONFIRMADA" | "CALCULADA" | "BASE", lastro: number, camadas: number): NormaResolvida =>
  ({ status: "OK", fonte, lastro, camadas, total: lastro * camadas, motivo: null });

export function resolverNorma(e: EntradaResolver): NormaResolvida {
  if (e.existente?.origem === "CONFIRMADA") {
    const { lastro, camadas, total } = e.existente;
    return { status: "OK", fonte: "CONFIRMADA", lastro, camadas, total, motivo: null };
  }

  const regra: Regra = e.regra ?? { tipo: "NENHUMA" };

  if (regra.tipo === "ALTURA_MAX_CM") {
    const pendente = (motivo: string): NormaResolvida => ({ status: "PENDENTE_CONFIRMACAO", fonte: null, motivo });
    if (!regra.alturaMaxCm) return pendente("regra de altura sem limite cadastrado");
    if (!e.alturaEmpilhadaCm) return pendente("falta a altura da caixa empilhada: o conferente confirma na descarga");
    if (!e.base) return pendente("sem lastro da planilha: o conferente confirma na descarga");
    const max = camadasPorAltura(regra.alturaMaxCm, e.alturaPaleteVazioCm, e.alturaEmpilhadaCm);
    if (max < 1) return pendente("caixa mais alta que o limite do cliente");
    return ok("CALCULADA", e.base.lastro, Math.min(e.base.camadas, max));
  }

  if (!e.base) return { status: "SEM_NORMA", fonte: null, motivo: "sem norma na planilha" };

  if (regra.tipo === "ALTURA_MENOS_N") {
    const camadas = e.base.camadas - (regra.n ?? 0);
    if (camadas < 1) return { status: "SEM_NORMA", fonte: null, motivo: "a regra do cliente deixaria o palete sem camadas" };
    return ok("BASE", e.base.lastro, camadas);
  }

  return { status: "OK", fonte: "BASE", ...e.base, motivo: null };
}
```

- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** commit `Normas: regra do cliente e resolucao da norma final`.

### Task 4: `planilha.ts`

**Files:** Create `src/lib/paletizacao/planilha.ts`, `tests/paletizacao/planilha.test.ts`.

**Interfaces:**
- Consumes: `normalizarDescricao`, `extrairTamanho` (Task 2).
- Produces: `MapaColunas`, `LinhaPlanilha`, `Situacao`, `NormaPlanilha`, `inteiroPositivo(v: unknown): number | null`, `decimalPositivo(v: unknown): number | null`, `validarNorma(lastro, camadas, total): { lastro: number | null; camadas: number | null; total: number | null; situacao: Situacao }`, `lerLinhas(matriz: unknown[][], mapa: MapaColunas, linhaCabecalho: number, origem: string): LinhaPlanilha[]`, `assinaturaCabecalho(cabecalho: unknown[]): string`, `prepararNormas(linhas: LinhaPlanilha[]): NormaPlanilha[]`, `normaValida(n: { situacao: Situacao }): boolean`.

- [ ] **Step 1: teste**

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { assinaturaCabecalho, inteiroPositivo, lerLinhas, prepararNormas, validarNorma } from "../../src/lib/paletizacao/planilha";

test("total = lastro x camadas: ok", () => {
  assert.deepEqual(validarNorma(10, 5, 50), { lastro: 10, camadas: 5, total: 50, situacao: "OK" });
});

test("colunas trocadas: a multiplicacao acha o total e corrige", () => {
  // lastro 12, mas camadas veio na coluna do total e o total na de camadas
  assert.deepEqual(validarNorma(12, 60, 5), { lastro: 12, camadas: 5, total: 60, situacao: "CORRIGIDA" });
  assert.deepEqual(validarNorma(60, 12, 5), { lastro: 12, camadas: 5, total: 60, situacao: "CORRIGIDA" });
});

test("nada fecha: invalida", () => {
  assert.equal(validarNorma(10, 5, 40).situacao, "INVALIDA");
});

test("sem total calcula; so total marca SO_TOTAL", () => {
  assert.deepEqual(validarNorma(10, 5, null), { lastro: 10, camadas: 5, total: 50, situacao: "OK" });
  assert.deepEqual(validarNorma(null, null, 60), { lastro: null, camadas: null, total: 60, situacao: "SO_TOTAL" });
});

test("inteiroPositivo aceita texto com virgula e recusa lixo", () => {
  assert.equal(inteiroPositivo("12,0"), 12);
  assert.equal(inteiroPositivo(8), 8);
  assert.equal(inteiroPositivo("abc"), null);
  assert.equal(inteiroPositivo(0), null);
  assert.equal(inteiroPositivo(2.5), null);
});

test("lerLinhas usa o mapa e pula linha vazia", () => {
  const matriz = [
    ["Titulo"],
    ["CODFAB", "Descricao", "Lastro", "Camada", "Total"],
    ["A1", "FRALDA M34", 10, 5, 50],
    [],
    ["", "FRALDA G28", "8", "6", ""],
  ];
  const linhas = lerLinhas(matriz, { codigo: 0, descricao: 1, lastro: 2, camadas: 3, total: 4 }, 1, "norma.xlsx · Aba1");
  assert.equal(linhas.length, 2);
  assert.deepEqual(linhas[0], {
    origem: "norma.xlsx · Aba1 · linha 3", codigo: "A1", descricao: "FRALDA M34", lastro: 10, camadas: 5, total: 50,
    caixaAlturaCm: null, caixaLarguraCm: null, caixaComprimentoCm: null,
  });
  assert.equal(linhas[1].codigo, null);
  assert.equal(linhas[1].lastro, 8);
});

test("assinatura do cabecalho ignora acento, caixa e celulas vazias no fim", () => {
  assert.equal(assinaturaCabecalho(["Código", " Descrição ", "Lastro", null, ""]), "CODIGO|DESCRICAO|LASTRO");
});

test("linha so com total e completada por outra aba com o mesmo tamanho", () => {
  const vazio = { codigo: null, caixaAlturaCm: null, caixaLarguraCm: null, caixaComprimentoCm: null };
  const normas = prepararNormas([
    { ...vazio, origem: "a", descricao: "FRALDA JUMBO XG24", lastro: null, camadas: null, total: 60 },
    { ...vazio, origem: "b", descricao: "FRALDA DN XG 24", lastro: 12, camadas: 5, total: 60 },
    { ...vazio, origem: "c", descricao: "FRALDA G28", lastro: null, camadas: null, total: 40 },
  ]);
  assert.equal(normas[0].situacao, "COMPLETADA");
  assert.equal(normas[0].lastro, 12);
  assert.equal(normas[0].camadas, 5);
  assert.equal(normas[0].tamanho, "XG24");
  assert.equal(normas[2].situacao, "SO_TOTAL");
});
```

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3: implementação**

```ts
// Le as linhas de uma planilha de norma ja mapeada e valida cada uma. A
// planilha chega como matriz (sheet_to_json com header: 1), lida no navegador.

import { extrairTamanho, normalizarDescricao } from "./descricao";

/** Indice da coluna de cada campo. Descricao e obrigatoria. */
export type MapaColunas = {
  codigo?: number;
  descricao: number;
  lastro?: number;
  camadas?: number;
  total?: number;
  caixaAltura?: number;
  caixaLargura?: number;
  caixaComprimento?: number;
};

export type LinhaPlanilha = {
  origem: string; // "arquivo · aba · linha N", para a tela de revisao
  codigo: string | null;
  descricao: string;
  lastro: number | null;
  camadas: number | null;
  total: number | null;
  caixaAlturaCm: number | null;
  caixaLarguraCm: number | null;
  caixaComprimentoCm: number | null;
};

export type Situacao = "OK" | "CORRIGIDA" | "COMPLETADA" | "SO_TOTAL" | "INVALIDA" | "VAZIA";

export type NormaPlanilha = LinhaPlanilha & { descricaoNorm: string; tamanho: string | null; situacao: Situacao };

function numero(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).trim().replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

export function inteiroPositivo(v: unknown): number | null {
  const n = numero(v);
  return n !== null && Number.isInteger(n) && n > 0 ? n : null;
}

export function decimalPositivo(v: unknown): number | null {
  const n = numero(v);
  return n !== null && n > 0 ? n : null;
}

/**
 * Confere total = lastro x camadas. Quando nao fecha, procura entre os tres
 * numeros o que e produto dos outros dois: esse e o total. Lastro e camadas
 * ficam na ordem em que vieram nas colunas, porque a multiplicacao nao diz
 * qual dos dois e qual.
 */
export function validarNorma(lastro: number | null, camadas: number | null, total: number | null) {
  if (lastro && camadas && total) {
    const v = [lastro, camadas, total];
    for (const k of [2, 0, 1]) {
      const [a, b] = v.filter((_, i) => i !== k);
      if (a * b === v[k]) return { lastro: a, camadas: b, total: v[k], situacao: (k === 2 ? "OK" : "CORRIGIDA") as Situacao };
    }
    return { lastro, camadas, total, situacao: "INVALIDA" as Situacao };
  }
  if (lastro && camadas) return { lastro, camadas, total: lastro * camadas, situacao: "OK" as Situacao };
  if (total) return { lastro: null, camadas: null, total, situacao: "SO_TOTAL" as Situacao };
  return { lastro, camadas, total, situacao: "VAZIA" as Situacao };
}

export function normaValida(n: { situacao: Situacao }): boolean {
  return n.situacao === "OK" || n.situacao === "CORRIGIDA" || n.situacao === "COMPLETADA";
}

export function lerLinhas(matriz: unknown[][], mapa: MapaColunas, linhaCabecalho: number, origem: string): LinhaPlanilha[] {
  const linhas: LinhaPlanilha[] = [];
  for (let i = linhaCabecalho + 1; i < matriz.length; i++) {
    const r = matriz[i] || [];
    const cel = (c?: number) => (c === undefined ? undefined : r[c]);
    const descricao = String(cel(mapa.descricao) ?? "").trim();
    const codigo = String(cel(mapa.codigo) ?? "").trim() || null;
    if (!descricao && !codigo) continue;
    linhas.push({
      origem: `${origem} · linha ${i + 1}`,
      codigo,
      descricao,
      lastro: inteiroPositivo(cel(mapa.lastro)),
      camadas: inteiroPositivo(cel(mapa.camadas)),
      total: inteiroPositivo(cel(mapa.total)),
      caixaAlturaCm: decimalPositivo(cel(mapa.caixaAltura)),
      caixaLarguraCm: decimalPositivo(cel(mapa.caixaLargura)),
      caixaComprimentoCm: decimalPositivo(cel(mapa.caixaComprimento)),
    });
  }
  return linhas;
}

/** Identifica o layout: cabecalhos normalizados, sem as celulas vazias do fim. */
export function assinaturaCabecalho(cabecalho: unknown[]): string {
  const nomes = cabecalho.map((c) => normalizarDescricao(c === null || c === undefined ? "" : String(c)));
  while (nomes.length && !nomes[nomes.length - 1]) nomes.pop();
  return nomes.join("|");
}

/**
 * Valida todas as linhas e completa as que so trazem o total com o
 * lastro x camadas de outra linha (outra aba/planilha) do mesmo codigo ou do
 * mesmo tamanho cujo produto da o mesmo total.
 */
export function prepararNormas(linhas: LinhaPlanilha[]): NormaPlanilha[] {
  const normas: NormaPlanilha[] = linhas.map((l) => ({
    ...l,
    ...validarNorma(l.lastro, l.camadas, l.total),
    descricaoNorm: normalizarDescricao(l.descricao),
    tamanho: extrairTamanho(l.descricao),
  }));
  for (const n of normas) {
    if (n.situacao !== "SO_TOTAL") continue;
    const par = normas.find((o) =>
      o !== n && (o.situacao === "OK" || o.situacao === "CORRIGIDA") && o.total === n.total &&
      ((n.codigo && o.codigo === n.codigo) || (n.tamanho && o.tamanho === n.tamanho)));
    if (par) {
      n.lastro = par.lastro;
      n.camadas = par.camadas;
      n.situacao = "COMPLETADA";
    }
  }
  return normas;
}
```

- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** commit `Normas: leitura e validacao das linhas da planilha do fornecedor`.

### Task 5: `casar.ts`

**Files:** Create `src/lib/paletizacao/casar.ts`, `tests/paletizacao/casar.test.ts`.

**Interfaces:**
- Consumes: `extrairTamanho` (Task 2), `NumerosNorma` (Task 3), `NormaPlanilha`, `normaValida`, `prepararNormas` (Task 4).
- Produces: `ProdutoParaCasar = { codigo: string; descricao: string }`, `Confianca = "ALTA" | "MEDIA" | "BAIXA"`, `Casamento = { codigo; descricao; fonte: "CODIGO" | "DESCRICAO" | null; confianca: Confianca; norma: NumerosNorma | null; linha: NormaPlanilha | null; candidatos: NormaPlanilha[]; motivo: string | null }`, `normalizarCodigo(c: string | null | undefined): string`, `casarProdutos(produtos: ProdutoParaCasar[], normas: NormaPlanilha[]): Casamento[]`.

- [ ] **Step 1: teste**

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { casarProdutos } from "../../src/lib/paletizacao/casar";
import { prepararNormas, LinhaPlanilha } from "../../src/lib/paletizacao/planilha";

const linha = (codigo: string | null, descricao: string, lastro: number, camadas: number, total: number): LinhaPlanilha =>
  ({ origem: "x", codigo, descricao, lastro, camadas, total, caixaAlturaCm: null, caixaLarguraCm: null, caixaComprimentoCm: null });

test("match por codigo (Softys): confianca ALTA, zeros a esquerda nao importam", () => {
  const normas = prepararNormas([linha("12345", "PAPEL HIG ELITE 30M", 8, 6, 48)]);
  const [c] = casarProdutos([{ codigo: "0012345", descricao: "PAPEL HIGIENICO ELITE" }], normas);
  assert.equal(c.fonte, "CODIGO");
  assert.equal(c.confianca, "ALTA");
  assert.deepEqual(c.norma, { lastro: 8, camadas: 6, total: 48 });
});

test("match por tamanho ignorando linha comercial (Unicharm)", () => {
  const normas = prepararNormas([linha("CF-9", "MAMYPOKO JUMBO M 34", 10, 6, 60), linha("CF-10", "MAMYPOKO JUMBO G 28", 10, 5, 50)]);
  const r = casarProdutos([
    { codigo: "789001", descricao: "FRALDA MAMYPOKO DN M34" },
    { codigo: "789002", descricao: "FRALDA MAMYPOKO SUPER PROTEÇÃO M 34 UN" },
  ], normas);
  for (const c of r) {
    assert.equal(c.fonte, "DESCRICAO");
    assert.equal(c.confianca, "MEDIA");
    assert.deepEqual(c.norma, { lastro: 10, camadas: 6, total: 60 });
  }
});

test("varios candidatos com a mesma norma continuam MEDIA", () => {
  const normas = prepararNormas([linha("A", "DN XG24", 12, 5, 60), linha("B", "HP XG 24", 12, 5, 60)]);
  const [c] = casarProdutos([{ codigo: "1", descricao: "FRALDA SP XG24" }], normas);
  assert.equal(c.confianca, "MEDIA");
  assert.equal(c.candidatos.length, 2);
});

test("candidatos com normas diferentes: BAIXA, sem norma", () => {
  const normas = prepararNormas([linha("A", "DN XG24", 12, 5, 60), linha("B", "HP XG 24", 10, 5, 50)]);
  const [c] = casarProdutos([{ codigo: "1", descricao: "FRALDA SP XG24" }], normas);
  assert.equal(c.confianca, "BAIXA");
  assert.equal(c.norma, null);
  assert.equal(c.candidatos.length, 2);
});

test("sem codigo igual e sem tamanho: BAIXA", () => {
  const normas = prepararNormas([linha("A", "DN XG24", 12, 5, 60)]);
  const [c] = casarProdutos([{ codigo: "1", descricao: "LENCO UMEDECIDO 48UN" }], normas);
  assert.equal(c.confianca, "BAIXA");
  assert.equal(c.fonte, null);
});

test("codigo igual mas linha invalida: BAIXA com motivo", () => {
  const normas = prepararNormas([linha("A", "DN XG24", 12, 5, 61)]);
  const [c] = casarProdutos([{ codigo: "A", descricao: "FRALDA XG24" }], normas);
  assert.equal(c.fonte, "CODIGO");
  assert.equal(c.confianca, "BAIXA");
  assert.equal(c.norma, null);
});
```

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3: implementação**

```ts
// Casa os produtos do fornecedor (codigo da NF) com as linhas da planilha de
// norma. Primeiro pelo codigo; quando o codigo da planilha e outro, pelo
// tamanho da fralda. O codigo gravado e sempre o da NF.

import { extrairTamanho } from "./descricao";
import { NormaPlanilha, normaValida } from "./planilha";
import { NumerosNorma } from "./regras";

export type ProdutoParaCasar = { codigo: string; descricao: string };
export type Confianca = "ALTA" | "MEDIA" | "BAIXA";
export type Casamento = {
  codigo: string;
  descricao: string;
  fonte: "CODIGO" | "DESCRICAO" | null;
  confianca: Confianca;
  norma: NumerosNorma | null;
  linha: NormaPlanilha | null;
  candidatos: NormaPlanilha[];
  motivo: string | null;
};

export function normalizarCodigo(c: string | null | undefined): string {
  return String(c ?? "").trim().toUpperCase().replace(/^0+(?=.)/, "");
}

const chave = (n: NormaPlanilha) => `${n.lastro}x${n.camadas}=${n.total}`;

function agrupar(mapa: Map<string, NormaPlanilha[]>, k: string, n: NormaPlanilha) {
  const lista = mapa.get(k);
  if (lista) lista.push(n);
  else mapa.set(k, [n]);
}

function decidir(p: ProdutoParaCasar, candidatos: NormaPlanilha[], fonte: "CODIGO" | "DESCRICAO", seUnica: Confianca, rotulo: string): Casamento {
  const comum = { codigo: p.codigo, descricao: p.descricao, fonte, candidatos };
  const validas = candidatos.filter(normaValida);
  if (validas.length === 0) {
    return { ...comum, confianca: "BAIXA", norma: null, linha: candidatos[0] ?? null, motivo: `${rotulo}: a linha da planilha não fecha lastro × camadas = total` };
  }
  const distintas = new Set(validas.map(chave));
  if (distintas.size > 1) {
    return { ...comum, confianca: "BAIXA", norma: null, linha: null, motivo: `${rotulo}: ${distintas.size} normas diferentes na planilha` };
  }
  const v = validas[0];
  return { ...comum, confianca: seUnica, norma: { lastro: v.lastro!, camadas: v.camadas!, total: v.total! }, linha: v, motivo: null };
}

export function casarProdutos(produtos: ProdutoParaCasar[], normas: NormaPlanilha[]): Casamento[] {
  const porCodigo = new Map<string, NormaPlanilha[]>();
  const porTamanho = new Map<string, NormaPlanilha[]>();
  for (const n of normas) {
    if (n.codigo) agrupar(porCodigo, normalizarCodigo(n.codigo), n);
    if (n.tamanho) agrupar(porTamanho, n.tamanho, n);
  }

  return produtos.map((p) => {
    const peloCodigo = porCodigo.get(normalizarCodigo(p.codigo));
    if (peloCodigo) return decidir(p, peloCodigo, "CODIGO", "ALTA", "código igual");

    const tamanho = extrairTamanho(p.descricao);
    const peloTamanho = tamanho ? porTamanho.get(tamanho) : undefined;
    if (peloTamanho) return decidir(p, peloTamanho, "DESCRICAO", "MEDIA", `tamanho ${tamanho}`);

    return {
      codigo: p.codigo, descricao: p.descricao, fonte: null, confianca: "BAIXA", norma: null, linha: null, candidatos: [],
      motivo: tamanho ? `nenhuma linha da planilha com tamanho ${tamanho}` : "sem código igual e sem tamanho na descrição",
    };
  });
}
```

- [ ] **Step 4:** `npm test` → PASS (todos os arquivos).
- [ ] **Step 5:** gates: `npx tsc --noEmit` (6 erros da base), `npx eslint src/lib/paletizacao` (0 erros).
- [ ] **Step 6:** commit `Normas: casamento da planilha com os produtos por codigo e por tamanho`.
