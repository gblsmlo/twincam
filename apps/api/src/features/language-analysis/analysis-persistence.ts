import { createHash } from 'node:crypto'

import { conflictError, notFoundError } from '@twincam/core/errors'
import {
  type AnalysisCard,
  type CardAnalysis,
  type CardSide,
  type CompletedAnalysis,
  type LexiconEntry,
  composeCardAnalysis,
  languageAnalysisErrorCodes,
} from '@twincam/core/language-analysis'
import { err, ok } from '@twincam/core/result'
import type { WorkspaceTx } from '@twincam/infra-database/client'
import {
  analysisJobs,
  collections,
  flashcardAnalyses,
  flashcards,
  lexiconEntries,
} from '@twincam/infra-database/schema'
import { type SQL, and, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm'

/** The only collection language today; the lexicon is keyed by it. */
export const LEXICON_LANGUAGE = 'en'

/** The content an analysis belongs to. An edit that changes either face changes it. */
export const analysisContentHash = (card: AnalysisCard): string =>
  createHash('sha256').update(`${card.front}\u0000${card.back}`).digest('hex')

type QueueableCard = AnalysisCard & { id: string }

/**
 * Workspace-scoped reads and writes of the analysis. Every operation receives
 * the transaction; the composition roots open it (Decision 019).
 */
export const createAnalysisOperations = (tx: WorkspaceTx, organizationId: string) => {
  // Active cards of active collections that teach a language: the only cards
  // the analysis applies to.
  const selectAnalyzableCards = (where: SQL | undefined) =>
    tx
      .select({ back: flashcards.back, front: flashcards.front, id: flashcards.id })
      .from(flashcards)
      .innerJoin(
        collections,
        and(
          eq(collections.organizationId, flashcards.organizationId),
          eq(collections.id, flashcards.collectionId),
        ),
      )
      .where(
        and(
          eq(flashcards.organizationId, organizationId),
          isNull(flashcards.archivedAt),
          isNull(collections.archivedAt),
          isNotNull(collections.language),
          where,
        ),
      )

  /**
   * Marks the cards pending and writes their jobs, in the caller's
   * transaction. A card whose analysis already matches its content is left
   * alone, unless `retryFailed` asks to run a failed one again.
   */
  const enqueue = async (cards: QueueableCard[], { retryFailed = false } = {}) => {
    if (cards.length === 0) return []

    const needsWork = retryFailed
      ? sql`${flashcardAnalyses.contentHash} <> excluded.content_hash or ${flashcardAnalyses.status} = 'failed'`
      : sql`${flashcardAnalyses.contentHash} <> excluded.content_hash`

    const queued = await tx
      .insert(flashcardAnalyses)
      .values(
        cards.map((card) => ({
          contentHash: analysisContentHash(card),
          flashcardId: card.id,
          organizationId,
        })),
      )
      .onConflictDoUpdate({
        set: {
          context: null,
          contentHash: sql`excluded.content_hash`,
          englishSide: null,
          forms: sql`'{}'::text[]`,
          status: 'pending',
          updatedAt: new Date(),
        },
        setWhere: needsWork,
        target: flashcardAnalyses.flashcardId,
      })
      .returning({ flashcardId: flashcardAnalyses.flashcardId })

    if (queued.length > 0) {
      await tx
        .insert(analysisJobs)
        .values(
          queued.map(({ flashcardId }) => ({
            flashcardId,
            id: crypto.randomUUID(),
            organizationId,
          })),
        )
        .onConflictDoNothing({
          target: analysisJobs.flashcardId,
          where: sql`status = 'pending'`,
        })
    }
    return queued.map(({ flashcardId }) => flashcardId)
  }

  return {
    enqueueFlashcards: async (flashcardIds: string[]) =>
      flashcardIds.length === 0
        ? []
        : enqueue(await selectAnalyzableCards(inArray(flashcards.id, flashcardIds))),

    enqueueCollection: async (collectionId: string) =>
      enqueue(await selectAnalyzableCards(eq(flashcards.collectionId, collectionId))),

    retryAnalysis: async ({
      collectionId,
      flashcardId,
    }: {
      collectionId: string
      flashcardId: string
    }) => {
      const [card] = await selectAnalyzableCards(
        and(eq(flashcards.collectionId, collectionId), eq(flashcards.id, flashcardId)),
      )
      if (!card) {
        return err(
          notFoundError(
            languageAnalysisErrorCodes.notFound,
            'O cartão não existe ou a coleção não tem idioma.',
          ),
        )
      }
      const queued = await enqueue([card], { retryFailed: true })
      if (queued.length > 0) return ok(undefined)

      const [current] = await tx
        .select({ status: flashcardAnalyses.status })
        .from(flashcardAnalyses)
        .where(
          and(
            eq(flashcardAnalyses.organizationId, organizationId),
            eq(flashcardAnalyses.flashcardId, flashcardId),
          ),
        )
      return current?.status === 'ready'
        ? err(conflictError(languageAnalysisErrorCodes.alreadyReady, 'A análise já está pronta.'))
        : ok(undefined)
    },

    /** The card while its analysis is pending for exactly this content; `null` otherwise. */
    loadPendingCard: async (flashcardId: string): Promise<AnalysisCard | null> => {
      const [row] = await tx
        .select({
          back: flashcards.back,
          contentHash: flashcardAnalyses.contentHash,
          front: flashcards.front,
        })
        .from(flashcardAnalyses)
        .innerJoin(flashcards, eq(flashcards.id, flashcardAnalyses.flashcardId))
        .innerJoin(
          collections,
          and(
            eq(collections.organizationId, flashcards.organizationId),
            eq(collections.id, flashcards.collectionId),
          ),
        )
        .where(
          and(
            eq(flashcardAnalyses.organizationId, organizationId),
            eq(flashcardAnalyses.flashcardId, flashcardId),
            eq(flashcardAnalyses.status, 'pending'),
            isNull(flashcards.archivedAt),
            isNull(collections.archivedAt),
            isNotNull(collections.language),
          ),
        )
      if (!row) return null
      const card = { back: row.back, front: row.front }
      return analysisContentHash(card) === row.contentHash ? card : null
    },

    completeAnalysis: async (
      flashcardId: string,
      card: AnalysisCard,
      analysis: CompletedAnalysis,
    ): Promise<boolean> => {
      const saved = await tx
        .update(flashcardAnalyses)
        .set({
          context: analysis.context,
          englishSide: analysis.englishSide,
          forms: analysis.forms,
          status: 'ready',
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(flashcardAnalyses.organizationId, organizationId),
            eq(flashcardAnalyses.flashcardId, flashcardId),
            eq(flashcardAnalyses.status, 'pending'),
            eq(flashcardAnalyses.contentHash, analysisContentHash(card)),
          ),
        )
        .returning({ flashcardId: flashcardAnalyses.flashcardId })
      return saved.length > 0
    },

    markFailed: async (flashcardId: string) => {
      await tx
        .update(flashcardAnalyses)
        .set({ status: 'failed', updatedAt: new Date() })
        .where(
          and(
            eq(flashcardAnalyses.organizationId, organizationId),
            eq(flashcardAnalyses.flashcardId, flashcardId),
            eq(flashcardAnalyses.status, 'pending'),
          ),
        )
    },

    /**
     * The analysis of each card in a language collection, words joined from
     * the lexicon: two queries for the whole set, never one per card. A card
     * outside a language collection has no entry.
     */
    loadCardAnalyses: async (flashcardIds: string[]): Promise<Map<string, CardAnalysis>> => {
      if (flashcardIds.length === 0) return new Map()

      const rows = await tx
        .select({
          context: flashcardAnalyses.context,
          englishSide: flashcardAnalyses.englishSide,
          flashcardId: flashcardAnalyses.flashcardId,
          forms: flashcardAnalyses.forms,
          status: flashcardAnalyses.status,
        })
        .from(flashcardAnalyses)
        .innerJoin(flashcards, eq(flashcards.id, flashcardAnalyses.flashcardId))
        .innerJoin(
          collections,
          and(
            eq(collections.organizationId, flashcards.organizationId),
            eq(collections.id, flashcards.collectionId),
          ),
        )
        .where(
          and(
            eq(flashcardAnalyses.organizationId, organizationId),
            inArray(flashcardAnalyses.flashcardId, flashcardIds),
            isNotNull(collections.language),
          ),
        )

      const forms = [...new Set(rows.flatMap((row) => (row.status === 'ready' ? row.forms : [])))]
      const entries =
        forms.length === 0
          ? []
          : await tx
              .select({ entry: lexiconEntries.entry })
              .from(lexiconEntries)
              .where(
                and(
                  eq(lexiconEntries.language, LEXICON_LANGUAGE),
                  inArray(lexiconEntries.form, forms),
                ),
              )
      const lexicon = new Map<string, LexiconEntry>(entries.map(({ entry }) => [entry.form, entry]))

      return new Map(
        rows.map((row): [string, CardAnalysis] => [
          row.flashcardId,
          row.status === 'ready'
            ? composeCardAnalysis(
                {
                  context: row.context,
                  englishSide: row.englishSide as CardSide | null,
                  forms: row.forms,
                },
                lexicon,
              )
            : { status: row.status as 'pending' | 'failed' },
        ]),
      )
    },
  }
}

export type AnalysisOperations = ReturnType<typeof createAnalysisOperations>
