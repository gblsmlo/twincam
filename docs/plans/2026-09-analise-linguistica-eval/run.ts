/**
 * Runs the reference set through the production pipeline — the worker's use
 * case and the OpenRouter analyzer, same prompt and schema — on DeepSeek,
 * and writes the raw answers to `results/<label>.json`.
 *
 *   bun --env-file .env docs/plans/2026-09-analise-linguistica-eval/run.ts
 *   bun --env-file .env docs/plans/2026-09-analise-linguistica-eval/run.ts \
 *     --temperature=0.5 --prompt=prompts/v3.txt --label=deepseek-t0.5-v3
 *
 * `--temperature` and `--prompt` vary the production request for tuning;
 * `--label` names the result file, the model by default.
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
import { readRuntimeEnv } from '../../../packages/infra/env/src/runtime'
import { type EvalItem, evalItems } from './items'

/** The beta runs on DeepSeek only; tuning varies its temperature and prompt, never the model. */
export const MODEL = 'deepseek/deepseek-v4-flash'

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

// Only a transport failure is retried: a malformed answer is what the
// evaluation measures.
const TRANSIENT = /OpenRouter answered (408|429|5\d\d)|timed out|TimeoutError|aborted/i

/** A tuning variant: what replaces the production request's temperature and system prompt. */
export type Variant = { systemPrompt?: string; temperature?: number }

const runItem = async (
  model: string,
  apiKey: string,
  item: EvalItem,
  variant: Variant,
): Promise<ItemRun> => {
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
        const body = JSON.parse(String(init.body)) as {
          messages: { content: string }[]
          temperature?: number
        } & Record<string, unknown>
        if (variant.temperature !== undefined) body.temperature = variant.temperature
        if (variant.systemPrompt !== undefined && body.messages[0]) {
          body.messages[0].content = variant.systemPrompt
        }
        init.body = JSON.stringify(body)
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

const runModel = async (model: string, apiKey: string, variant: Variant, label: string) => {
  const queue = [...evalItems]
  const runs: ItemRun[] = []
  const worker = async () => {
    for (let item = queue.shift(); item; item = queue.shift()) {
      const run = await runItem(model, apiKey, item, variant)
      runs.push(run)
      process.stdout.write(run.error ? 'x' : '.')
    }
  }
  const started = performance.now()
  await Promise.all(Array.from({ length: CONCURRENCY }, worker))
  const order = new Map(evalItems.map((item, index) => [item.id, index]))
  runs.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))
  await Bun.write(
    resultFile(label),
    `${JSON.stringify({ label, model, ranAt: new Date().toISOString(), runs, variant }, null, 2)}\n`,
  )
  // The results are versioned, so they follow the repository's formatter.
  Bun.spawnSync(['bunx', 'biome', 'format', '--write', resultFile(label)])
  const failed = runs.filter((run) => run.error).length
  process.stdout.write(
    ` ${label}: ${runs.length - failed}/${runs.length} ok in ${Math.round((performance.now() - started) / 1000)} s\n`,
  )
}

if (import.meta.main) {
  const apiKey = readRuntimeEnv().OPENROUTER_API_KEY
  if (!apiKey) throw new Error('OPENROUTER_API_KEY is not set; run with --env-file .env')
  await mkdir(resultsDir, { recursive: true })
  const args = process.argv.slice(2)
  const flag = (name: string) =>
    args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3)
  const temperature = flag('temperature')
  const promptFile = flag('prompt')
  const variant: Variant = {
    systemPrompt: promptFile
      ? await Bun.file(path.join(import.meta.dir, promptFile)).text()
      : undefined,
    temperature: temperature === undefined ? undefined : Number(temperature),
  }
  const label = flag('label') ?? MODEL
  process.stdout.write(`${label} `)
  await runModel(MODEL, apiKey, variant, label)
}
