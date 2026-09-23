# Plano inicial de persistência de flashcards

Estado: execução iniciada para o recorte confirmado de coleções e cartões. A implementação assume coleção como deck, dados da organização ativa e cartões criáveis pela API; confirmar os limites dos campos e a experiência de cadastro de cartões antes de expor esses formulários no Web.

## Ponto de partida

- `apps/web/src/features/collections/collections-page.tsx` mantém três decks de exemplo e cria coleções apenas em `useState`.
- `apps/web/src/features/flashcards/flashcards-page.tsx` mantém listas e cartões fixos; a revisão e o XP da sessão não sobrevivem à navegação.
- `apps/web/src/features/notifications/notifications-page.tsx` também usa dados fixos. `notification_outbox` é infraestrutura de entrega, não a lista de notificações do usuário.
- `projects` é a referência executável para contrato, adapter, transação de workspace, migration e testes de isolamento.

## Primeiro recorte proposto

Persistir a criação e a listagem de uma coleção e os cartões que ela contém. O botão de estudar deve abrir os cartões da coleção selecionada. Progresso, sequência, XP, favoritos, comentários, curtidas, visibilidade e notificações ficam fora deste primeiro recorte; os números e rótulos dos mocks não definem essas regras.

Antes de codificar, fixar o vocabulário: a tela chama o mesmo objeto de “coleção”, “deck” e “nota”. A proposta usa **coleção** como contêiner de cartões. Se deck for uma entidade distinta, rever as relações e os casos de uso antes da migration.

| Dado candidato | Campos mínimos para o primeiro recorte | Invariante a decidir |
| --- | --- | --- |
| `collections` | id opaco, `organization_id`, nome, descrição opcional, autor, timestamps | unicidade do nome por organização ou nomes repetidos? |
| `flashcards` | id opaco, `organization_id`, `collection_id`, frente em português, verso em inglês, exemplo opcional, timestamps | ordem manual, exclusão e edição entram na primeira entrega? |

Ambas seguem provisoriamente o modelo de dados da organização ativa de `projects`. A relação cartão → coleção usa chave estrangeira composta para impedir associações entre organizações inclusive em escrita direta no banco, além de RLS em cada tabela.

## Execução iniciada

- Core: schemas Zod, regras de campo, port e casos de uso de criação.
- Infra: tabelas Drizzle `collections` e `flashcards`, schema de escrita com `drizzle-zod`, policy RLS e migration `0005` com `FORCE ROW LEVEL SECURITY` e grants mínimos.
- API: endpoints para criar/listar coleções e criar/listar cartões sob uma coleção; a organização vem do ator autenticado.
- Migration `0005` foi gerada e aplicada ao PostgreSQL local após ordenar a FK composta depois do índice único que ela referencia.
- Migration `0006` acrescenta constraints no banco para recusar nomes, descrições e textos vazios, formados só por espaços ou sem normalização. Os comprimentos de coluna agora usam os mesmos limites de `field-rules.ts`.
- Limites provisórios declarados em `field-rules.ts`: nome 1–80, descrição até 280, frente/verso 1–1000 e exemplo até 2000 caracteres. Rever com o produto antes de estabilizar contratos.
- A suíte PostgreSQL cobre duas organizações, `WITH CHECK`, ausência de contexto, FK cruzada, rollback e recusa das novas constraints. Os casos passaram localmente após aplicar migrations `0005` e `0006`.
- A jornada E2E de coleções passou; a suíte E2E completa ainda tem uma falha de onboarding fora desta fatia, que espera um texto fixo do dashboard.
- `bun run lint:ci`, `bun run typecheck` e `bun run test` passaram. O limite desta fatia segue sendo coleções/cartões; sessão, respostas e progresso persistidos dependem das decisões de ownership e regras de avaliação registradas no plano da v1.

## Validação e fronteiras

1. Na fase `engineering-contract`, declarar schemas Zod públicos explícitos para criação, listagem e leitura em `packages/core/src/<capability>/schemas.ts`; inferir tipos desses schemas. Definir port e casos de uso a partir das operações reais. Limites de nome e texto compartilhados com as colunas ficam em `field-rules.ts` (Decisões 002, 012 e 020).
2. Na fase `engineering-persistence`, declarar tabelas, chaves, índices e policies em Drizzle. Derivar o schema interno de escrita com `drizzle-zod` e aplicar refinamentos apenas para regras que a coluna não expressa. Não publicar row ou schema derivado como contrato HTTP (Decisões 002 e 004).
3. No adapter, projetar só os campos usados e converter a row para o contrato por mapper. Usar builders Drizzle para CRUD e consultas; SQL completo só com justificativa, owner e teste no README do módulo (Decisões 003 e 004).
4. Na API, receber `organizationId` do contexto autenticado. Validar body, params e query nos `options` da rota; mapear `Result` para HTTP. O Web consome o client tipado por `api.<resource>` (Decisões 002 e 013).

## Isolamento, transação e migration

- Criar cada tabela com `organization_id` obrigatório, índice conforme filtros reais e policy com `USING` e `WITH CHECK` sobre `app.workspace_id`. A migration inclui `FORCE ROW LEVEL SECURITY` e `GRANT` mínimo para `twincam_workspace`, conforme `packages/infra/database/README.md` e Decisão 017.
- Construir o repository vinculado à organização uma vez. `repository.ts` abre `withWorkspaceTransaction`; operações recebem `tx` e mantêm filtro explícito por organização. Criar coleção e seus cartões numa mesma transação quando forem um único comando (Decisões 003 e 019).
- Gerar migrations pelo Drizzle Kit a partir de `packages/infra/database`; acrescentar migration customizada para o que o Kit não expressa. Validar em banco limpo.
- Cobrir em PostgreSQL real: organização B não lê nem escreve dados de A; `WITH CHECK` recusa inserção/alteração cruzada; sem contexto não há acesso; falha após escrita provoca rollback. Incluir uma tentativa de vincular cartão de B à coleção de A.

## Sequência de execução

1. Confirmar os limites dos campos, a unicidade do nome e a origem inicial dos cartões.
2. Usar `engineering-contract` para contratos Zod, port e casos de uso, com testes de regra.
3. Usar `engineering-persistence` para schema Drizzle, migration, adapter e testes de isolamento.
4. Usar `engineering-api` para rotas e contrato OpenAPI; `engineering-web` para trocar mocks pelo client e passar o id da coleção à revisão.
5. Usar `engineering-validation` após cada alteração de código: `lint:ci`, `typecheck`, `test`; `storybook:test` para componentes/stories, `test:e2e` para a jornada de rota/sessão/persistência. Reportar PostgreSQL ausente como bloqueio da integração, nunca como teste aprovado.

## Perguntas pendentes

1. Os dados de exemplo existentes devem ser carregados como seed ou a organização começará sem coleções?
2. Nomes de coleção podem se repetir? Quais devem ser os limites e campos obrigatórios?
3. A interface da primeira entrega terá formulário para criar cartões ou eles chegam de outra origem?

Fontes: [mapa de arquitetura](../00-architecture-map.md), [fluxo de entrega](../engineering/feature-delivery-flow.md), [baseline de persistência](../engineering/drizzle-first-persistence.md), [índice de decisões](../decisions/README.md).
