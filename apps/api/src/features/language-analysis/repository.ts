import type { AnalysisRequestsRepository, AnalysisStore } from '@twincam/core/language-analysis'
import { db } from '@twincam/infra-database/client'
import { applyWorkspaceContext, withWorkspaceTransaction } from '@twincam/infra-database/workspace'

import { createAnalysisOperations } from './analysis-persistence'
import { type ClaimedJob, createAnalysisQueueOperations } from './analysis-queue-persistence'

/**
 * Composition roots of the slice, and the owners of every transaction in it
 * (Decision 019). The card's analysis is workspace data and runs under the
 * workspace role; the queue and the lexicon are global and run as the owner.
 */

export const createDrizzleAnalysisRequestsRepository = (
  organizationId: string,
): AnalysisRequestsRepository => ({
  retryAnalysis: (input) =>
    withWorkspaceTransaction(organizationId, (tx) =>
      createAnalysisOperations(tx, organizationId).retryAnalysis(input),
    ),
})

export const createDrizzleAnalysisStore = ({ model }: { model: string }): AnalysisStore => {
  const queue = createAnalysisQueueOperations(db)
  return {
    completeAnalysis: (job, card, analysis) =>
      withWorkspaceTransaction(job.organizationId, (tx) =>
        createAnalysisOperations(tx, job.organizationId).completeAnalysis(
          job.flashcardId,
          card,
          analysis,
        ),
      ),
    findLexiconEntries: (forms) => queue.findLexiconEntries(forms),
    loadPendingCard: (job) =>
      withWorkspaceTransaction(job.organizationId, (tx) =>
        createAnalysisOperations(tx, job.organizationId).loadPendingCard(job.flashcardId),
      ),
    saveLexiconEntries: (entries) => queue.saveLexiconEntries(entries, model),
  }
}

export const createDrizzleAnalysisQueue = () => {
  const queue = createAnalysisQueueOperations(db)
  return {
    claimJobs: queue.claimJobs,
    finishJob: queue.finishJob,
    rescheduleJob: (job: ClaimedJob, delayMs: number, error: string) =>
      db.transaction((tx) => createAnalysisQueueOperations(tx).rescheduleJob(job, delayMs, error)),
    /**
     * Drops the job and marks the card failed, atomically. The owner's work
     * goes first: entering the workspace role afterwards is one-way for the
     * rest of the transaction. A card edited while this job ran has a newer
     * job waiting, and its content is not the one that failed.
     */
    giveUpJob: (job: ClaimedJob) =>
      db.transaction(async (tx) => {
        const queue = createAnalysisQueueOperations(tx)
        await queue.finishJob(job.id)
        if (await queue.hasPendingJob(job.flashcardId)) return
        await applyWorkspaceContext(tx, job.organizationId)
        await createAnalysisOperations(tx, job.organizationId).markFailed(job.flashcardId)
      }),
  }
}

export type AnalysisQueue = ReturnType<typeof createDrizzleAnalysisQueue>
