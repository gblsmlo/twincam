import { isErr } from '@twincam/core/result'
import {
  type StudyRepository,
  abandonStudySession,
  answerStudyCard,
  answerStudyCardRequestSchema,
  getStudyProgress,
  getStudySession,
  startStudySession,
  startStudySessionRequestSchema,
  studyProgressResponseSchema,
  studySessionParamsSchema,
  studySessionResponseSchema,
} from '@twincam/core/study'
import { Elysia } from 'elysia'

import { toHttpErrorResponse } from '../../libs/domain-error-status'
import { errorStatuses, mapValidationError } from '../../libs/http-errors'
import { type ActorResolver, createAuthGuard, requireActorContext } from '../auth'
import { createDrizzleStudyRepository } from './repository'

export type StudyRouteDependencies = {
  createRepository?: (organizationId: string) => StudyRepository
  generateId?: () => string
  resolveActor?: ActorResolver
}

export const createStudyRoutes = ({
  createRepository = createDrizzleStudyRepository,
  generateId = () => crypto.randomUUID(),
  resolveActor,
}: StudyRouteDependencies = {}) =>
  new Elysia({ prefix: '/api/study/sessions' })
    .use(createAuthGuard(resolveActor ? { resolveActor } : {}))
    .derive({ as: 'local' }, ({ actorContext }) => {
      const actor = requireActorContext(actorContext)
      return {
        actorUserId: actor.userId,
        repository: createRepository(actor.organizationId),
      }
    })
    .onError(mapValidationError)
    .get(
      '/progress',
      async ({ actorUserId, repository, set }) => {
        const result = await getStudyProgress({ userId: actorUserId }, repository)
        if (isErr(result)) {
          const { body, status } = toHttpErrorResponse(result.error)
          set.status = status
          return body
        }
        return { progress: result.value }
      },
      {
        detail: { tags: ['Study'] },
        response: { 200: studyProgressResponseSchema, ...errorStatuses },
      },
    )
    .post(
      '/',
      async ({ actorUserId, body, repository, set }) => {
        const result = await startStudySession(
          { ...body, userId: actorUserId },
          { generateId, repository },
        )
        if (isErr(result)) {
          const { body: error, status } = toHttpErrorResponse(result.error)
          set.status = status
          return error
        }
        set.status = 201
        return { session: result.value }
      },
      {
        body: startStudySessionRequestSchema,
        detail: { tags: ['Study'] },
        response: { 201: studySessionResponseSchema, ...errorStatuses },
      },
    )
    .get(
      '/:sessionId',
      async ({ actorUserId, params, repository, set }) => {
        const result = await getStudySession(
          { sessionId: params.sessionId, userId: actorUserId },
          repository,
        )
        if (isErr(result)) {
          const { body, status } = toHttpErrorResponse(result.error)
          set.status = status
          return body
        }
        return { session: result.value }
      },
      {
        detail: { tags: ['Study'] },
        params: studySessionParamsSchema,
        response: { 200: studySessionResponseSchema, ...errorStatuses },
      },
    )
    .post(
      '/:sessionId/answers',
      async ({ actorUserId, body, params, repository, set }) => {
        const result = await answerStudyCard(
          { ...body, sessionId: params.sessionId, userId: actorUserId },
          repository,
        )
        if (isErr(result)) {
          const { body: error, status } = toHttpErrorResponse(result.error)
          set.status = status
          return error
        }
        return { session: result.value }
      },
      {
        body: answerStudyCardRequestSchema,
        detail: { tags: ['Study'] },
        params: studySessionParamsSchema,
        response: { 200: studySessionResponseSchema, ...errorStatuses },
      },
    )
    .post(
      '/:sessionId/abandon',
      async ({ actorUserId, params, repository, set }) => {
        const result = await abandonStudySession(
          { sessionId: params.sessionId, userId: actorUserId },
          repository,
        )
        if (isErr(result)) {
          const { body, status } = toHttpErrorResponse(result.error)
          set.status = status
          return body
        }
        return { session: result.value }
      },
      {
        detail: { tags: ['Study'] },
        params: studySessionParamsSchema,
        response: { 200: studySessionResponseSchema, ...errorStatuses },
      },
    )
