import { healthResponseSchema } from '@twincam/core/contracts/health'
import { traceHttpRequest } from '@twincam/observability/runtime'
import { Elysia } from 'elysia'

import { createAuthHandlerRoutes, createAuthRoutes } from './features/auth'
import { createCollectionsRoutes } from './features/collections/collections.routes'
import { createHealthResponse } from './features/health'
import { createAnalysisRoutes } from './features/language-analysis/analysis.routes'
import { createProjectRoutes } from './features/projects'
import { createSpeechRoutes } from './features/speech/speech.routes'
import { createStudyRoutes } from './features/study/study.routes'
import { createUserRoutes } from './features/users'
import { mapValidationError } from './libs/http-errors'

/**
 * API composition, kept apart from `server.ts` because the mounting is what
 * needs to be exercisable: `app.handle()` over the whole app catches plugin
 * interaction defects no isolated route reveals.
 */
export const createApp = () =>
  new Elysia()
    .onError(({ code, set }) => mapValidationError({ code, set }))
    .get('/health', ({ request }) => traceHttpRequest(request, () => createHealthResponse()), {
      response: { 200: healthResponseSchema },
    })
    .use(createAuthHandlerRoutes())
    .use(createAuthRoutes())
    .use(createUserRoutes())
    .use(createProjectRoutes())
    .use(createCollectionsRoutes())
    .use(createAnalysisRoutes())
    .use(createSpeechRoutes())
    .use(createStudyRoutes())

export type App = ReturnType<typeof createApp>
