# BUG-001: concurrent queries stall a Bun SQL transaction

**State:** Resolved in `feat/language-analysis` by awaiting transaction queries
one at a time. The driver defect itself stays open upstream.

## Environment

- Revision: `388b96b` on `feat/language-analysis`.
- Bun 1.3.14, `drizzle-orm/bun-sql` 0.44, PostgreSQL 17 (Compose), client with
  `prepare: true`.

## Reproduction

`apps/api/src/features/study/study.integration.test.ts`, with `getProgress`
and `loadSession` in `study-persistence.ts` sending their queries under
`Promise.all` inside `withWorkspaceTransaction`:

```bash
bun test --env-file ../../.env src/features/study
```

Observed: two or three of seven tests time out at 5 s, a different set on each
run. While a test hangs, `pg_stat_activity` shows its connection
`idle in transaction`, waiting on `ClientRead`, after the first query of the
`Promise.all` returned: the server waits for the client, and the client never
sends the next query.

## Hypothesis

Bun SQL loses a response or a pending query when several queries are
pipelined on the connection a transaction reserves. Not confirmed against the
driver's source.

## Prevention

`WorkspaceTx` in `packages/infra/database/src/client.ts` says to await its
queries one at a time. `Promise.all` across separate transactions, as the
analysis worker does, is not affected.

## Closing condition

The study suite passes repeatedly with the queries sequential (5 of 5 runs,
against 0 of 3 before). Revisit if a Bun release fixes pipelining inside a
reserved connection.
