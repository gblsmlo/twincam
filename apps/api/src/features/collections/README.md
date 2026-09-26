# Collections

Coleções e cartões são dados da organização ativa. O identificador da
organização vem do ator autenticado e fica vinculado na composição do
repositório.

## Autoridades

| Responsabilidade | Dono |
| --- | --- |
| Limites de campos e contrato Zod | `@twincam/core/collections` |
| Necessidades da aplicação na persistência | `@twincam/core/collections` § `contracts.ts` |
| Tabelas, chave composta e policies RLS | `@twincam/infra-database/schema` |
| Validação de escrita alinhada às colunas | `@twincam/infra-database/schemas/collections` |
| Queries, cursor e classificação de coleção ausente | `collections-persistence.ts` |
| Row → contrato público | `collections.mapper.ts` |
| Limite da transação de workspace | `repository.ts` |
| HTTP e validação de borda | `collections.routes.ts` |

## Invariantes

- A coleção reúne flashcards por assunto; cada cartão usa frente, verso e
  observações genéricas (Decision 026, [índice de decisões](../../../../../docs/decisions/README.md)).
- Toda leitura e escrita passa por `withWorkspaceTransaction` e mantém filtro
  explícito por `organization_id`.
- Arquivar é lógico: `archived_at` tira coleções/cartões das listas e de novas
  sessões, sem remover as linhas referenciadas pelas sessões anteriores.
- Editar atualiza o conteúdo corrente; sessões antigas continuam ligadas ao
  cartão e exibem o texto atual dele (Decision 025).
- Cada cartão carrega `organization_id`; a FK composta impede associar um
  cartão de uma organização a uma coleção de outra.
- Os comprimentos de coluna usam as regras canônicas de Core. Constraints do
  banco também recusam texto vazio, só com espaços ou não normalizado, mesmo
  quando a escrita não passa pelos schemas da API.
- `repository.ts` abre transações. As operações recebem `tx` e não iniciam
  transações próprias.
- Listagens usam cursor baseado em `created_at` e `id`, sem total.
- Cada coleção da lista traz `stats`: `flashcardCount` conta os cartões ativos
  da organização; `accuracy` e `lastStudiedAt` vêm só das respostas do ator,
  com a regra de acerto da Decision 024. As três saem de duas consultas
  agrupadas por página, nunca uma por coleção. É a única leitura desta fatia
  sobre `study_sessions` e `study_answers`, somente leitura; a escrita delas
  continua em `features/study`.
- Em coleção com idioma, criar ou editar um cartão, ou dar idioma à coleção,
  enfileira a análise linguística na mesma transação (outbox; Decision 028).
  A fila é da fatia `language-analysis`; aqui só se compõe a chamada.
- Não há exceção de SQL completo neste módulo.

## Rotas

| Método e caminho | Operação |
| --- | --- |
| `GET /api/collections` | lista coleções da organização ativa |
| `POST /api/collections` | cria coleção |
| `POST /api/collections/provision-defaults` | repõe itens iniciais ausentes sem substituir conteúdo existente |
| `PATCH /api/collections/:collectionId` | edita nome, descrição, cor e idioma |
| `DELETE /api/collections/:collectionId` | arquiva coleção e cartões ativos |
| `GET /api/collections/:collectionId/flashcards` | lista cartões da coleção |
| `POST /api/collections/:collectionId/flashcards` | cria cartão na coleção |
| `PATCH /api/collections/:collectionId/flashcards/:flashcardId` | edita cartão |
| `DELETE /api/collections/:collectionId/flashcards/:flashcardId` | arquiva cartão |

Uma nova operação declara o contrato em Core, implementa query e mapper aqui,
mantém a organização ligada ao repository e adiciona a validação de isolamento
no PostgreSQL real. O seed inicial pertence à fronteira de persistência e roda
com o contexto RLS da organização; a criação da organização dispara o seed e o
onboarding repete a operação para oferecer recuperação idempotente.
