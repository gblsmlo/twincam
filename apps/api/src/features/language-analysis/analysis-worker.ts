import {
  type AnalysisStore,
  type LanguageAnalyzer,
  processAnalysisJob,
} from '@twincam/core/language-analysis'
import { logEvent } from '@twincam/observability/runtime'

import type { ClaimedJob } from './analysis-queue-persistence'

/** After this many attempts the card shows the failure and waits for a manual retry. */
export const MAX_ATTEMPTS = 4

/** 30 s, 2 min, 8 min: long enough for a provider outage or a rate limit to pass. */
export const retryDelayMs = (attempts: number) => 30_000 * 4 ** (attempts - 1)

export type AnalysisWorkerQueue = {
  claimJobs(limit: number): Promise<ClaimedJob[]>
  finishJob(jobId: string): Promise<void>
  giveUpJob(job: ClaimedJob): Promise<void>
  rescheduleJob(job: ClaimedJob, delayMs: number, error: string): Promise<void>
}

export type AnalysisWorkerDependencies = {
  analyzer: LanguageAnalyzer
  concurrency: number
  queue: AnalysisWorkerQueue
  store: AnalysisStore
}

const describeError = (error: unknown) =>
  (error instanceof Error ? error.message : String(error)).slice(0, 500)

export const createAnalysisWorker = ({
  analyzer,
  concurrency,
  queue,
  store,
}: AnalysisWorkerDependencies) => {
  const handle = async (job: ClaimedJob) => {
    const context = { attempts: job.attempts, flashcardId: job.flashcardId, service: 'worker' }
    // Only a job reclaimed after its worker died gets past MAX_ATTEMPTS: a
    // thrown error gives up at the limit. Without this, a card that crashes
    // the process would be claimed forever.
    if (job.attempts > MAX_ATTEMPTS) {
      await queue.giveUpJob(job)
      logEvent({ context, level: 'error', message: 'analysis.job.abandoned' })
      return
    }
    try {
      const outcome = await processAnalysisJob(job, { analyzer, store })
      await queue.finishJob(job.id)
      logEvent({ context: { ...context, ...outcome }, level: 'info', message: 'analysis.job.done' })
    } catch (error) {
      const reason = describeError(error)
      if (job.attempts >= MAX_ATTEMPTS) {
        await queue.giveUpJob(job)
        logEvent({
          context: { ...context, reason },
          level: 'error',
          message: 'analysis.job.failed',
        })
        return
      }
      await queue.rescheduleJob(job, retryDelayMs(job.attempts), reason)
      logEvent({ context: { ...context, reason }, level: 'warn', message: 'analysis.job.retry' })
    }
  }

  return {
    /** Claims and processes one batch; the number of jobs it took. */
    runOnce: async (): Promise<number> => {
      const jobs = await queue.claimJobs(concurrency)
      await Promise.all(jobs.map(handle))
      return jobs.length
    },
  }
}

const pause = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms)
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer)
        resolve()
      },
      { once: true },
    )
  })

/**
 * Polls while the queue is empty and drains it without pausing while it is
 * not. Polling every second is the simplest thing that works; LISTEN/NOTIFY
 * waits for a latency complaint (Decision 028).
 */
export const runAnalysisWorker = async (
  worker: ReturnType<typeof createAnalysisWorker>,
  { pollMs = 1_000, signal }: { pollMs?: number; signal: AbortSignal },
) => {
  while (!signal.aborted) {
    const processed = await worker.runOnce().catch((error: unknown) => {
      logEvent({
        context: { reason: describeError(error), service: 'worker' },
        level: 'error',
        message: 'analysis.worker.batch_failed',
      })
      return 0
    })
    if (processed === 0) await pause(pollMs, signal)
  }
}
