import {
  type CollectionsRepository,
  collectionListQuerySchema,
  collectionListResponseSchema,
  collectionParamsSchema,
  collectionResponseSchema,
  createCollectionRequestSchema,
  createCollection as createCollectionUseCase,
  createFlashcardRequestSchema,
  createFlashcard as createFlashcardUseCase,
  flashcardListQuerySchema,
  flashcardListResponseSchema,
  flashcardResponseSchema,
} from '@twincam/core/collections'
import { isErr } from '@twincam/core/result'
import { Elysia } from 'elysia'

import { toHttpErrorResponse } from '../../libs/domain-error-status'
import { errorStatuses, mapValidationError } from '../../libs/http-errors'
import { type ActorResolver, createAuthGuard, requireActorContext } from '../auth'
import { createDrizzleCollectionsRepository } from './repository'

export type CollectionsRouteDependencies = {
  createRepository?: (organizationId: string) => CollectionsRepository
  generateId?: () => string
  resolveActor?: ActorResolver
}

export const createCollectionsRoutes = ({
  createRepository = createDrizzleCollectionsRepository,
  generateId = () => crypto.randomUUID(),
  resolveActor,
}: CollectionsRouteDependencies = {}) =>
  new Elysia({ prefix: '/api/collections' })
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
      '/',
      async ({ query, repository, set }) => {
        const result = await repository.listCollections(query)
        if (isErr(result)) {
          const { body, status } = toHttpErrorResponse(result.error)
          set.status = status
          return body
        }
        return result.value
      },
      {
        detail: { tags: ['Collections'] },
        query: collectionListQuerySchema,
        response: { 200: collectionListResponseSchema, ...errorStatuses },
      },
    )
    .post(
      '/',
      async ({ actorUserId, body, repository, set }) => {
        const collection = await createCollectionUseCase(
          { ...body, actorUserId },
          { generateId, repository },
        )
        set.status = 201
        return { collection }
      },
      {
        body: createCollectionRequestSchema,
        detail: { tags: ['Collections'] },
        response: { 201: collectionResponseSchema, ...errorStatuses },
      },
    )
    .get(
      '/:collectionId/flashcards',
      async ({ params, query, repository, set }) => {
        const result = await repository.listFlashcards({
          collectionId: params.collectionId,
          filter: query,
        })
        if (isErr(result)) {
          const { body, status } = toHttpErrorResponse(result.error)
          set.status = status
          return body
        }
        return result.value
      },
      {
        detail: { tags: ['Collections'] },
        params: collectionParamsSchema,
        query: flashcardListQuerySchema,
        response: { 200: flashcardListResponseSchema, ...errorStatuses },
      },
    )
    .post(
      '/:collectionId/flashcards',
      async ({ body, params, repository, set }) => {
        const result = await createFlashcardUseCase(
          { ...body, collectionId: params.collectionId },
          { generateId, repository },
        )
        if (isErr(result)) {
          const { body: errorBody, status } = toHttpErrorResponse(result.error)
          set.status = status
          return errorBody
        }
        set.status = 201
        return { flashcard: result.value }
      },
      {
        body: createFlashcardRequestSchema,
        detail: { tags: ['Collections'] },
        params: collectionParamsSchema,
        response: { 201: flashcardResponseSchema, ...errorStatuses },
      },
    )
