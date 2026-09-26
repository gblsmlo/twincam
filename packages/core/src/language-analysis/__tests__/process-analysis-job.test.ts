import { describe, expect, test } from 'bun:test'

import type {
  AnalysisCard,
  AnalysisStore,
  AnalyzerRequest,
  CompletedAnalysis,
  LanguageAnalyzer,
} from '../contracts'
import type { AnalyzerOutput, LexiconEntry } from '../schemas'
import { processAnalysisJob } from '../use-cases/process-analysis-job'

const job = { flashcardId: 'card-1', organizationId: 'org-1' }

const entry = (form: string, overrides: Partial<LexiconEntry> = {}): LexiconEntry => ({
  form,
  forms: null,
  inflection: null,
  ipa: `/${form}/`,
  lemma: form,
  meaning: `significado de ${form}`,
  partOfSpeech: 'noun',
  soundsLike: form.toUpperCase(),
  vowelSound: 'Vogal curta.',
  ...overrides,
})

const storeWith = (card: AnalysisCard | null, lexicon: LexiconEntry[] = [], current = true) => {
  const saved: LexiconEntry[] = []
  const completed: CompletedAnalysis[] = []
  const store: AnalysisStore = {
    completeAnalysis: async (_job, _card, analysis) => {
      completed.push(analysis)
      return current
    },
    findLexiconEntries: async (forms) => lexicon.filter((item) => forms.includes(item.form)),
    loadPendingCard: async () => card,
    saveLexiconEntries: async (entries) => {
      saved.push(...entries)
    },
  }
  return { completed, saved, store }
}

const analyzerReturning = (output: AnalyzerOutput) => {
  const requests: AnalyzerRequest[] = []
  const analyzer: LanguageAnalyzer = {
    analyze: async (request) => {
      requests.push(request)
      return output
    },
  }
  return { analyzer, requests }
}

const unusedAnalyzer: LanguageAnalyzer = {
  analyze: async () => {
    throw new Error('the analyzer must not be called')
  },
}

describe('processAnalysisJob', () => {
  test('skips a card with nothing pending', async () => {
    const { store } = storeWith(null)
    expect(await processAnalysisJob(job, { analyzer: unusedAnalyzer, store })).toEqual({
      status: 'skipped',
    })
  })

  test('completes a single known word from the lexicon, without calling the analyzer', async () => {
    const { completed, store } = storeWith({ back: 'ação', front: 'action' }, [entry('action')])

    const outcome = await processAnalysisJob(job, { analyzer: unusedAnalyzer, store })

    expect(outcome).toEqual({ analyzerCalled: false, generatedForms: 0, status: 'completed' })
    expect(completed).toEqual([{ context: null, englishSide: 'front', forms: ['action'] }])
  })

  test('asks only for the forms the lexicon lacks, and the sentence context of a phrase', async () => {
    const { completed, saved, store } = storeWith(
      { back: 'Eu comprei um carro vermelho.', front: 'I bought a red car.' },
      [entry('car')],
    )
    const context = {
      grammarTip: null,
      ipa: '/aɪ bɔːt ə rɛd kɑːr/',
      words: [
        {
          form: 'bought',
          meaning: 'comprei',
          tense: { explanation: 'Passado.', name: 'Simple Past' },
        },
      ],
    }
    const { analyzer, requests } = analyzerReturning({
      context,
      englishSide: 'front',
      words: [entry('bought'), entry('red')],
    })

    const outcome = await processAnalysisJob(job, { analyzer, store })

    expect(requests[0]).toMatchObject({
      englishSide: 'front',
      forms: { back: [], front: ['bought', 'red'] },
      sentenceForms: { back: [], front: ['bought', 'red', 'car'] },
      withContext: true,
    })
    expect(saved.map((item) => item.form)).toEqual(['bought', 'red'])
    expect(completed).toEqual([{ context, englishSide: 'front', forms: ['bought', 'red', 'car'] }])
    expect(outcome).toEqual({ analyzerCalled: true, generatedForms: 2, status: 'completed' })
  })

  test('lets the analyzer pick the English face when the words do not tell', async () => {
    const { completed, store } = storeWith({ back: 'correndo', front: 'running' })
    const { analyzer, requests } = analyzerReturning({
      context: null,
      englishSide: 'front',
      words: [entry('running')],
    })

    await processAnalysisJob(job, { analyzer, store })

    expect(requests[0]).toMatchObject({
      englishSide: null,
      forms: { back: ['correndo'], front: ['running'] },
      sentenceForms: { back: ['correndo'], front: ['running'] },
      withContext: false,
    })
    expect(completed[0]).toEqual({ context: null, englishSide: 'front', forms: ['running'] })
  })

  test('takes the face the lexicon already knows as English, without calling the analyzer', async () => {
    const { completed, store } = storeWith({ back: 'running', front: 'correndo' }, [
      entry('running'),
    ])

    const outcome = await processAnalysisJob(job, { analyzer: unusedAnalyzer, store })

    expect(outcome).toEqual({ analyzerCalled: false, generatedForms: 0, status: 'completed' })
    expect(completed).toEqual([{ context: null, englishSide: 'back', forms: ['running'] }])
  })

  test('never stores a word the card does not have', async () => {
    const { saved, store } = storeWith({ back: 'correndo', front: 'running' })
    const { analyzer } = analyzerReturning({
      context: null,
      englishSide: 'front',
      words: [entry('Running'), entry('jogging'), entry('correndo')],
    })

    await processAnalysisJob(job, { analyzer, store })

    expect(saved.map((item) => item.form)).toEqual(['running'])
  })

  test('stores an empty analysis when neither face is English', async () => {
    const { completed, saved, store } = storeWith({ back: 'Expelliarmus.', front: 'Qual feitiço?' })
    const { analyzer } = analyzerReturning({ context: null, englishSide: 'none', words: [] })

    await processAnalysisJob(job, { analyzer, store })

    expect(saved).toEqual([])
    expect(completed).toEqual([{ context: null, englishSide: null, forms: [] }])
  })

  test('reports a card edited while it was analyzed as stale', async () => {
    const { store } = storeWith({ back: 'ação', front: 'action' }, [entry('action')], false)
    expect(await processAnalysisJob(job, { analyzer: unusedAnalyzer, store })).toEqual({
      status: 'stale',
    })
  })
})
