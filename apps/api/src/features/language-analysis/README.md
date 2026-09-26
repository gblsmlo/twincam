# Language analysis

A análise linguística dos cartões de coleções com idioma (Decision 027): gerada
em segundo plano por um worker e guardada em dois níveis de cache
(Decision 028, [índice de decisões](../../../../../docs/decisions/README.md)).

## Autoridades

| Responsabilidade | Dono |
| --- | --- |
| Contrato, tokenização, detecção do lado em inglês e o caso de uso do job | `@twincam/core/language-analysis` |
| Tabelas, policies e grants | `@twincam/infra-database/schema` · migration `0012` |
| Enfileirar, ler e completar a análise do cartão (workspace) | `analysis-persistence.ts` |
| Fila e léxico, globais (conexão dona, fora do workspace) | `analysis-queue-persistence.ts` |
| Limites de transação | `repository.ts` |
| Chamada ao modelo | `openrouter-analyzer.ts` |
| Laço, retry e desistência | `analysis-worker.ts` · entrada em `src/worker.ts` |
| HTTP | `analysis.routes.ts` |

## Invariantes

- O job nasce na transação que grava o cartão (`features/collections/repository.ts`).
  Um cartão cuja análise já corresponde ao conteúdo não é reenfileirado.
- O worker só grava se o `content_hash` ainda for o do cartão que ele leu; uma
  edição no meio descarta o resultado antigo.
- O papel do workspace lê o léxico e só insere jobs da própria organização; a
  leitura da fila e a escrita do léxico são do worker.
- `giveUpJob` apaga o job como dono antes de entrar no papel do workspace para
  marcar a falha: `SET LOCAL ROLE` não tem volta dentro da transação.
- Não há exceção de SQL completo neste módulo.

## Rodar

- `bun run dev:worker` (ou o serviço `worker` do Compose). Sem
  `OPENROUTER_API_KEY` o worker sai na hora e os cartões ficam pendentes.
- `OPENROUTER_MODEL` troca o modelo sem deploy; `ANALYSIS_WORKER_CONCURRENCY`
  controla quantos jobs rodam juntos.

## Rotas

| Método e caminho | Operação |
| --- | --- |
| `POST /api/collections/:collectionId/flashcards/:flashcardId/analysis/retry` | reenfileira uma análise que falhou (`202`); `409` se já está pronta |
