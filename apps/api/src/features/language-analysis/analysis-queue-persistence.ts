import type { AnalysisJob, LexiconEntry } from '@twincam/core/language-analysis'
import type { db } from '@twincam/infra-database/client'
import { analysisJobs, lexiconEntries } from '@twincam/infra-database/schema'
import { and, asc, eq, inArray, lt, lte, or, sql } from 'drizzle-orm'

import { LEXICON_LANGUAGE } from './analysis-persistence'

/**
 * The worker's side of the queue and the lexicon. Both are global tables that
 * no workspace owns, so these run on the owner connection, outside the
 * workspace transaction — like the identity lookups in `features/auth`.
 */
type OwnerExecutor = Pick<typeof db, 'delete' | 'insert' | 'select' | 'update'>

export type ClaimedJob = AnalysisJob & { attempts: number; id: string }

/** A worker that died mid-job leaves it `processing`; after this long it is claimable again. */
const PROCESSING_TIMEOUT = sql`now() - interval '5 minutes'`

export const createAnalysisQueueOperations = (executor: OwnerExecutor) => ({
  /**
   * Takes up to `limit` due jobs in one statement. `SKIP LOCKED` lets several
   * workers claim side by side without taking the same job.
   */
  claimJobs: async (limit: number): Promise<ClaimedJob[]> => {
    const due = executor
      .select({ id: analysisJobs.id })
      .from(analysisJobs)
      .where(
        or(
          and(eq(analysisJobs.status, 'pending'), lte(analysisJobs.runAfter, sql`now()`)),
          and(eq(analysisJobs.status, 'processing'), lt(analysisJobs.lockedAt, PROCESSING_TIMEOUT)),
        ),
      )
      .orderBy(asc(analysisJobs.runAfter), asc(analysisJobs.id))
      .limit(limit)
      .for('update', { skipLocked: true })

    return executor
      .update(analysisJobs)
      .set({
        attempts: sql`${analysisJobs.attempts} + 1`,
        lockedAt: sql`now()`,
        status: 'processing',
      })
      .where(inArray(analysisJobs.id, due))
      .returning({
        attempts: analysisJobs.attempts,
        flashcardId: analysisJobs.flashcardId,
        id: analysisJobs.id,
        organizationId: analysisJobs.organizationId,
      })
  },

  finishJob: async (jobId: string) => {
    await executor.delete(analysisJobs).where(eq(analysisJobs.id, jobId))
  },

  /**
   * Whether the card has another job, waiting or already running: one an edit
   * enqueued after the job being finished, which is deleted by then.
   */
  hasOtherJob: async (flashcardId: string) => {
    const [row] = await executor
      .select({ id: analysisJobs.id })
      .from(analysisJobs)
      .where(eq(analysisJobs.flashcardId, flashcardId))
      .limit(1)
    return row !== undefined
  },

  /**
   * Puts the job back as pending after `delayMs`. When the card was edited
   * meanwhile a newer pending job already exists, and that one stays.
   */
  rescheduleJob: async (job: ClaimedJob, delayMs: number, error: string) => {
    await executor.delete(analysisJobs).where(eq(analysisJobs.id, job.id))
    await executor
      .insert(analysisJobs)
      .values({
        attempts: job.attempts,
        flashcardId: job.flashcardId,
        id: job.id,
        lastError: error,
        organizationId: job.organizationId,
        runAfter: new Date(Date.now() + delayMs),
      })
      .onConflictDoNothing({ target: analysisJobs.flashcardId, where: sql`status = 'pending'` })
  },

  findLexiconEntries: async (forms: string[]): Promise<LexiconEntry[]> => {
    if (forms.length === 0) return []
    const rows = await executor
      .select({ entry: lexiconEntries.entry })
      .from(lexiconEntries)
      .where(
        and(eq(lexiconEntries.language, LEXICON_LANGUAGE), inArray(lexiconEntries.form, forms)),
      )
    return rows.map(({ entry }) => entry)
  },

  saveLexiconEntries: async (entries: LexiconEntry[], model: string) => {
    if (entries.length === 0) return
    await executor
      .insert(lexiconEntries)
      .values(
        entries.map((entry) => ({ entry, form: entry.form, language: LEXICON_LANGUAGE, model })),
      )
      .onConflictDoNothing({ target: [lexiconEntries.language, lexiconEntries.form] })
  },
})

export type AnalysisQueueOperations = ReturnType<typeof createAnalysisQueueOperations>
