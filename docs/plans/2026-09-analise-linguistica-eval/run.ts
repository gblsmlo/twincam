/**
 * Runs the reference set through the production pipeline — the worker's use
 * case and the OpenRouter analyzer, same prompt and schema — once per model,
 * and writes each model's raw answers to `results/<model>.json`.
 *
 *   bun --env-file .env docs/plans/2026-09-analise-linguistica-eval/run.ts [model...]
 *
 * Every item starts from an empty lexicon, so every word is generated.
 */
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

import { createOpenRouterAnalyzer } from '../../../apps/api/src/features/language-analysis/openrouter-analyzer'
import {
  type AnalyzerOutput,
  type CompletedAnalysis,
  type LexiconEntry,
  processAnalysisJob,
} from '../../../packages/core/src/language-analysis'
import { type EvalItem, evalItems } from './items'

export const candidateModels = [
  'deepseek/deepseek-v4-flash',
  'openai/gpt-5-nano',
  'google/gemini-2.5-flash-lite',
  'mistralai/mistral-small-2603',
  'google/gemini-3.1-flash-lite',
  'google/gemini-3.8-flash',
  'anthropic/claude-haiku-4.5',
]

export type ItemRun = {
  id: string
  attempts: number
  latencyMs: number
  error: string | null
  output: AnalyzerOutput | null
  entries: LexiconEntry[]
  analysis: CompletedAnalysis | null
  usage: { cost?: number; completion_tokens?: number; prompt_tokens?: number } | null
}

export const resultsDir = path.join(import.meta.dir, 'results')
export const resultFile = (model: string) =>
  path.join(resultsDir, `${model.replace('/', '__')}.json`)

const CONCURRENCY = 4

/**
 * What a model needs to differ from the production request to be served at
 * all; production would carry the same override if the model were chosen.
 */
const requestOverrides: Record<string, (body: Record<string, unknown>) => void> = {
  // GPT-5 rejects `temperature` and cannot turn reasoning off, only down.
  'openai/gpt-5-nano': (body) => {
    delete body.temperature
    body.reasoning = { effort: 'minimal' }
  },
  'google/gemini-3.8-flash': (body) => {
    body.reasoning = { effort: 'minimal' }
  },
}

// Mistral rate-limits upstream at four concurrent calls.
const concurrency: Record<string, number> = { 'mistralai/mistral-small-2603': 1 }
// Only a transport failure is retried: a malformed answer is what the
// evaluation measures.
const TRANSIENT = /OpenRouter answered (408|429|5\d\d)|timed out|TimeoutError|aborted/i

const runItem = async (model: string, apiKey: string, item: EvalItem): Promise<ItemRun> => {
  const run: ItemRun = {
    analysis: null,
    attempts: 0,
    entries: [],
    error: null,
    id: item.id,
    latencyMs: 0,
    output: null,
    usage: null,
  }

  while (run.attempts < 4) {
    if (run.attempts > 0) await Bun.sleep(2_000 * 3 ** run.attempts)
    run.attempts += 1
    const analyzer = createOpenRouterAnalyzer({
      apiKey,
      appName: 'twincam-eval',
      appUrl: 'http://localhost',
      fetch: (async (url: string, init: RequestInit) => {
        const override = requestOverrides[model]
        if (override) {
          const body = JSON.parse(String(init.body)) as Record<string, unknown>
          override(body)
          init.body = JSON.stringify(body)
        }
        const response = await fetch(url, init)
        if (response.ok) {
          const body = (await response.clone().json()) as { usage?: ItemRun['usage'] }
          run.usage = body.usage ?? null
        }
        return response
      }) as typeof fetch,
      model,
      timeoutMs: 120_000,
    })
    const recording = {
      analyze: async (request: Parameters<typeof analyzer.analyze>[0]) => {
        run.output = await analyzer.analyze(request)
        return run.output
      },
    }
    const started = performance.now()
    try {
      run.entries = []
      await processAnalysisJob(
        { flashcardId: item.id, organizationId: 'eval' },
        {
          analyzer: recording,
          store: {
            completeAnalysis: async (_job, _card, analysis) => {
              run.analysis = analysis
              return true
            },
            findLexiconEntries: async () => [],
            loadPendingCard: async () => ({ back: item.back, front: item.front }),
            saveLexiconEntries: async (entries) => {
              run.entries = entries
            },
          },
        },
      )
      run.error = null
    } catch (error) {
      run.error = (error instanceof Error ? error.message : String(error)).slice(0, 500)
    }
    run.latencyMs = Math.round(performance.now() - started)
    if (!run.error || !TRANSIENT.test(run.error)) break
  }
  return run
}

const runModel = async (model: string, apiKey: string) => {
  const queue = [...evalItems]
  const runs: ItemRun[] = []
  const worker = async () => {
    for (let item = queue.shift(); item; item = queue.shift()) {
      const run = await runItem(model, apiKey, item)
      runs.push(run)
      process.stdout.write(run.error ? 'x' : '.')
    }
  }
  const started = performance.now()
  await Promise.all(Array.from({ length: concurrency[model] ?? CONCURRENCY }, worker))
  const order = new Map(evalItems.map((item, index) => [item.id, index]))
  runs.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))
  await Bun.write(
    resultFile(model),
    `${JSON.stringify({ model, ranAt: new Date().toISOString(), runs }, null, 2)}\n`,
  )
  // The results are versioned, so they follow the repository's formatter.
  Bun.spawnSync(['bunx', 'biome', 'format', '--write', resultFile(model)])
  const failed = runs.filter((run) => run.error).length
  process.stdout.write(
    ` ${model}: ${runs.length - failed}/${runs.length} ok in ${Math.round((performance.now() - started) / 1000)} s\n`,
  )
}

if (import.meta.main) {
  const apiKey = process.env.OPENROUTER_API_KEY
  if (!apiKey) throw new Error('OPENROUTER_API_KEY is not set; run with --env-file .env')
  await mkdir(resultsDir, { recursive: true })
  const models = process.argv.slice(2)
  for (const model of models.length ? models : candidateModels) {
    process.stdout.write(`${model} `)
    await runModel(model, apiKey)
  }
}
