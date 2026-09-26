import { serverEnv } from '@twincam/infra-env/server'
import { logEvent } from '@twincam/observability/runtime'

import {
  createAnalysisWorker,
  runAnalysisWorker,
} from './features/language-analysis/analysis-worker'
import { createOpenRouterAnalyzer } from './features/language-analysis/openrouter-analyzer'
import {
  createDrizzleAnalysisQueue,
  createDrizzleAnalysisStore,
} from './features/language-analysis/repository'

// The analysis worker: a second process from the API image (Decision 028).
// Without a key it stops at once instead of claiming jobs it cannot finish,
// which would spend their retries.
if (!serverEnv.OPENROUTER_API_KEY) {
  logEvent({
    context: { service: 'worker' },
    level: 'error',
    message: 'analysis.worker.missing_key: set OPENROUTER_API_KEY to generate the analyses',
  })
  process.exit(1)
}

const controller = new AbortController()
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => controller.abort())
}

const worker = createAnalysisWorker({
  analyzer: createOpenRouterAnalyzer({
    apiKey: serverEnv.OPENROUTER_API_KEY,
    appName: serverEnv.APP_NAME,
    appUrl: serverEnv.APP_URL,
    model: serverEnv.OPENROUTER_MODEL,
  }),
  concurrency: serverEnv.ANALYSIS_WORKER_CONCURRENCY,
  queue: createDrizzleAnalysisQueue(),
  store: createDrizzleAnalysisStore({ model: serverEnv.OPENROUTER_MODEL }),
})

logEvent({
  context: { model: serverEnv.OPENROUTER_MODEL, service: 'worker' },
  level: 'info',
  message: 'analysis.worker.started',
})
await runAnalysisWorker(worker, { signal: controller.signal })
process.exit(0)
