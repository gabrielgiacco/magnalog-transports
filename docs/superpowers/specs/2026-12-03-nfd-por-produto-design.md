# NFD por produto da avaria — design

Data: 2026-12-03 · Aprovado pelo dono na conversa.

## Problema

Avaria com vários produtos recebe várias NFDs (o cliente emite uma por
produto, ou uma para alguns). Hoje a NFD liga só na avaria, sem dizer a que
produto se refere.

A NFD vem com código e descrição **do cliente** (Raia, Martins, DPC…), não do
fornecedor: em 12 NFDs de avarias multi-produto, 0 casaram por código ou
descrição. Por isso o vínculo é escolhido à mão.

## Decisões

- Muitos-para-muitos: uma NFD pode cobrir vários produtos e um produto pode
  ter a devolução dividida em várias NFDs.
- Só o vínculo; não se guarda quantidade por NFD (a unidade da NFD é a do
  cliente e não soma com a da avaria).
- Avaria com 1 produto: vínculo automático no upload.
- Avaria com 2+ produtos: após o upload, janela por NFD importada para marcar
  os produtos; pode "Vincular depois" (NFD fica com selo "sem produto").
- Avaria sem produto: nada muda.

## Dados

```prisma
model NotaDevolucaoProduto {
  id              String   @id @default(cuid())
  notaDevolucaoId String
  avariaProdutoId String
  createdAt       DateTime @default(now())
  notaDevolucao NotaDevolucao @relation(fields: [notaDevolucaoId], references: [id], onDelete: Cascade)
  avariaProduto AvariaProduto @relation(fields: [avariaProdutoId], references: [id], onDelete: Cascade)
  @@unique([notaDevolucaoId, avariaProdutoId])
  @@index([avariaProdutoId])
}
```

`NotaDevolucao.vinculosProduto` e `AvariaProduto.vinculosNfd`. Aditivo; vai
com `db push` após conferir o `migrate diff` sem DROP.

## API

- `POST /api/avarias/[id]/devolucao`: se a avaria tem exatamente 1 produto,
  cria o vínculo; devolve `criadas: [{ id, numero }]` para a tela abrir a
  janela.
- `PATCH /api/avarias/[id]/devolucao` `{ devolucaoId, produtoIds }`: troca o
  conjunto de vínculos da NFD. Valida que a NFD e todos os produtos são da
  mesma avaria.
- `GET /api/avarias/[id]`: produtos trazem `nfds: [{ id, numero }]`; NFDs
  trazem `produtoIds`.

## Tela (avarias/[id])

- Coluna **NFD** em "Produtos afetados" (números ou "—").
- Card da NFD: produtos vinculados, selo "sem produto" quando a avaria tem 2+
  produtos e a NFD nenhum, botão "Vincular produtos".
- Componente novo `VincularNfdModal.tsx`: itens da NFD (código/descrição/
  quantidade do cliente) como referência e caixinhas dos produtos da avaria,
  mostrando as NFDs já ligadas a cada um.

## Dados antigos

Script único: NFDs de avarias com exatamente 1 produto ganham o vínculo.
As demais ficam para vincular pelo botão.

## Fora do escopo

Declaração de Saída, Depósito, etiqueta.
