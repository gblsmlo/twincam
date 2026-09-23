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

- Toda leitura e escrita passa por `withWorkspaceTransaction` e mantém filtro
  explícito por `organization_id`.
- Cada cartão carrega `organization_id`; a FK composta impede associar um
  cartão de uma organização a uma coleção de outra.
- Os comprimentos de coluna usam as regras canônicas de Core. Constraints do
  banco também recusam texto vazio, só com espaços ou não normalizado, mesmo
  quando a escrita não passa pelos schemas da API.
- `repository.ts` abre transações. As operações recebem `tx` e não iniciam
  transações próprias.
- Listagens usam cursor baseado em `created_at` e `id`, sem total.
- Não há exceção de SQL completo neste módulo.

## Rotas

| Método e caminho | Operação |
| --- | --- |
| `GET /api/collections` | lista coleções da organização ativa |
| `POST /api/collections` | cria coleção |
| `GET /api/collections/:collectionId/flashcards` | lista cartões da coleção |
| `POST /api/collections/:collectionId/flashcards` | cria cartão na coleção |

Uma nova operação declara o contrato em Core, implementa query e mapper aqui,
mantém a organização ligada ao repository e adiciona a validação de isolamento
no PostgreSQL real.
