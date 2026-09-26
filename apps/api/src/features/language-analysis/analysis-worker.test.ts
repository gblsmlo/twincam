import { describe, expect, test } from 'bun:test'
import type { AnalysisStore, LanguageAnalyzer } from '@twincam/core/language-analysis'

import type { ClaimedJob } from './analysis-queue-persistence'
import {
  type AnalysisWorkerQueue,
  MAX_ATTEMPTS,
  createAnalysisWorker,
  retryDelayMs,
} from './analysis-worker'

const job = (attempts: number): ClaimedJob => ({
  attempts,
  flashcardId: 'card-1',
  id: 'job-1',
  organizationId: 'org-1',
})

const recordingQueue = (jobs: ClaimedJob[]) => {
  const calls: string[] = []
  const queue: AnalysisWorkerQueue = {
    claimJobs: async () => jobs,
    finishJob: async (id) => {
      calls.push(`finish ${id}`)
    },
    giveUpJob: async (claimed) => {
      calls.push(`give up ${claimed.id}`)
    },
    rescheduleJob: async (claimed, delayMs, error) => {
      calls.push(`reschedule ${claimed.id} in ${delayMs} ms: ${error}`)
    },
  }
  return { calls, queue }
}

// A card whose single word is already known: the analyzer is never needed.
const store: AnalysisStore = {
  completeAnalysis: async () => true,
  findLexiconEntries: async (forms) =>
    forms.map((form) => ({
      form,
      forms: null,
      inflection: null,
      ipa: '/x/',
      lemma: form,
      meaning: 'x',
      partOfSpeech: 'noun',
      soundsLike: 'X',
      vowelSound: 'x',
    })),
  loadPendingCard: async () => ({ back: 'ação', front: 'action' }),
  saveLexiconEntries: async () => {},
}

const failingStore: AnalysisStore = {
  ...store,
  loadPendingCard: async () => ({ back: 'correndo', front: 'running' }),
}

const failingAnalyzer: LanguageAnalyzer = {
  analyze: async () => {
    throw new Error('OpenRouter answered 503')
  },
}

describe('analysis worker', () => {
  test('finishes the job it processed', async () => {
    const { calls, queue } = recordingQueue([job(1)])
    const worker = createAnalysisWorker({ analyzer: failingAnalyzer, concurrency: 2, queue, store })

    expect(await worker.runOnce()).toBe(1)
    expect(calls).toEqual(['finish job-1'])
  })

  test('reschedules a failure with a growing delay', async () => {
    const { calls, queue } = recordingQueue([job(2)])
    const worker = createAnalysisWorker({
      analyzer: failingAnalyzer,
      concurrency: 1,
      queue,
      store: failingStore,
    })

    await worker.runOnce()
    expect(calls).toEqual([`reschedule job-1 in ${retryDelayMs(2)} ms: OpenRouter answered 503`])
    expect(retryDelayMs(1)).toBeLessThan(retryDelayMs(2))
  })

  test('gives up after the last attempt', async () => {
    const { calls, queue } = recordingQueue([job(MAX_ATTEMPTS)])
    const worker = createAnalysisWorker({
      analyzer: failingAnalyzer,
      concurrency: 1,
      queue,
      store: failingStore,
    })

    await worker.runOnce()
    expect(calls).toEqual(['give up job-1'])
  })

  test('gives up a job reclaimed past the limit without processing it', async () => {
    const { calls, queue } = recordingQueue([job(MAX_ATTEMPTS + 1)])
    const loaded: string[] = []
    const worker = createAnalysisWorker({
      analyzer: failingAnalyzer,
      concurrency: 1,
      queue,
      store: {
        ...store,
        loadPendingCard: async (claimed) => {
          loaded.push(claimed.flashcardId)
          return null
        },
      },
    })

    await worker.runOnce()
    expect(calls).toEqual(['give up job-1'])
    expect(loaded).toEqual([])
  })
})
