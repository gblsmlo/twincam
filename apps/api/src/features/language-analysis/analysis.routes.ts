import type { AnalysisRequestsRepository } from '@twincam/core/language-analysis'
import {
  flashcardAnalysisParamsSchema,
  retryAnalysisResponseSchema,
} from '@twincam/core/language-analysis'
import { isErr } from '@twincam/core/result'
import { Elysia } from 'elysia'

import { toHttpErrorResponse } from '../../libs/domain-error-status'
import { errorStatuses, mapValidationError } from '../../libs/http-errors'
import { type ActorResolver, createAuthGuard, requireActorContext } from '../auth'
import { createDrizzleAnalysisRequestsRepository } from './repository'

export type AnalysisRouteDependencies = {
  createRepository?: (organizationId: string) => AnalysisRequestsRepository
  resolveActor?: ActorResolver
}

export const createAnalysisRoutes = ({
  createRepository = createDrizzleAnalysisRequestsRepository,
  resolveActor,
}: AnalysisRouteDependencies = {}) =>
  new Elysia({ prefix: '/api/collections' })
    .use(createAuthGuard(resolveActor ? { resolveActor } : {}))
    .derive({ as: 'local' }, ({ actorContext }) => ({
      repository: createRepository(requireActorContext(actorContext).organizationId),
    }))
    .onError(mapValidationError)
    .post(
      '/:collectionId/flashcards/:flashcardId/analysis/retry',
      async ({ params, repository, set }) => {
        const result = await repository.retryAnalysis(params)
        if (isErr(result)) {
          const { body, status } = toHttpErrorResponse(result.error)
          set.status = status
          return body
        }
        // Accepted: the worker produces the analysis later.
        set.status = 202
        return { queued: true as const }
      },
      {
        detail: { tags: ['Language analysis'] },
        params: flashcardAnalysisParamsSchema,
        response: { 202: retryAnalysisResponseSchema, ...errorStatuses },
      },
    )
