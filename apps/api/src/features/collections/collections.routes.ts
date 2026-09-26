import {
  type CollectionsRepository,
  archiveCollection as archiveCollectionUseCase,
  archiveFlashcard as archiveFlashcardUseCase,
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
  flashcardParamsSchema,
  flashcardResponseSchema,
  updateCollectionRequestSchema,
  updateCollection as updateCollectionUseCase,
  updateFlashcardRequestSchema,
  updateFlashcard as updateFlashcardUseCase,
} from '@twincam/core/collections'
import { isErr } from '@twincam/core/result'
import { seedDefaultCollections } from '@twincam/infra-database/seed-default-collections'
import { Elysia, t } from 'elysia'

import { toHttpErrorResponse } from '../../libs/domain-error-status'
import { errorStatuses, mapValidationError } from '../../libs/http-errors'
import { type ActorResolver, createAuthGuard, requireActorContext } from '../auth'
import { createDrizzleCollectionsRepository } from './repository'

export type CollectionsRouteDependencies = {
  createRepository?: (organizationId: string) => CollectionsRepository
  generateId?: () => string
  provisionDefaults?: (organizationId: string, userId: string) => Promise<void>
  resolveActor?: ActorResolver
}

export const createCollectionsRoutes = ({
  createRepository = createDrizzleCollectionsRepository,
  generateId = () => crypto.randomUUID(),
  provisionDefaults = seedDefaultCollections,
  resolveActor,
}: CollectionsRouteDependencies = {}) =>
  new Elysia({ prefix: '/api/collections' })
    .use(createAuthGuard(resolveActor ? { resolveActor } : {}))
    .derive({ as: 'local' }, ({ actorContext }) => {
      const actor = requireActorContext(actorContext)
      return {
        actorOrganizationId: actor.organizationId,
        actorUserId: actor.userId,
        repository: createRepository(actor.organizationId),
      }
    })
    .onError(mapValidationError)
    .get(
      '/',
      async ({ actorUserId, query, repository, set }) => {
        const result = await repository.listCollections({
          filter: query,
          viewerUserId: actorUserId,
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
        query: collectionListQuerySchema,
        response: { 200: collectionListResponseSchema, ...errorStatuses },
      },
    )
    .post(
      '/provision-defaults',
      async ({ actorOrganizationId, actorUserId }) => {
        await provisionDefaults(actorOrganizationId, actorUserId)
        return { provisioned: true as const }
      },
      {
        detail: { tags: ['Collections'] },
        response: { 200: t.Object({ provisioned: t.Literal(true) }), ...errorStatuses },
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
    .patch(
      '/:collectionId',
      async ({ body, params, repository, set }) => {
        const result = await updateCollectionUseCase(
          { ...body, collectionId: params.collectionId },
          repository,
        )
        if (isErr(result)) {
          const { body: errorBody, status } = toHttpErrorResponse(result.error)
          set.status = status
          return errorBody
        }
        return { collection: result.value }
      },
      {
        body: updateCollectionRequestSchema,
        detail: { tags: ['Collections'] },
        params: collectionParamsSchema,
        response: { 200: collectionResponseSchema, ...errorStatuses },
      },
    )
    .delete(
      '/:collectionId',
      async ({ params, repository, set }) => {
        const result = await archiveCollectionUseCase(params.collectionId, repository)
        if (isErr(result)) {
          const { body, status } = toHttpErrorResponse(result.error)
          set.status = status
          return body
        }
        return { archived: true as const }
      },
      {
        detail: { tags: ['Collections'] },
        params: collectionParamsSchema,
        response: { 200: t.Object({ archived: t.Literal(true) }), ...errorStatuses },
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
    .patch(
      '/:collectionId/flashcards/:flashcardId',
      async ({ body, params, repository, set }) => {
        const result = await updateFlashcardUseCase(
          { ...body, collectionId: params.collectionId, flashcardId: params.flashcardId },
          repository,
        )
        if (isErr(result)) {
          const { body: errorBody, status } = toHttpErrorResponse(result.error)
          set.status = status
          return errorBody
        }
        return { flashcard: result.value }
      },
      {
        body: updateFlashcardRequestSchema,
        detail: { tags: ['Collections'] },
        params: flashcardParamsSchema,
        response: { 200: flashcardResponseSchema, ...errorStatuses },
      },
    )
    .delete(
      '/:collectionId/flashcards/:flashcardId',
      async ({ params, repository, set }) => {
        const result = await archiveFlashcardUseCase(
          { collectionId: params.collectionId, flashcardId: params.flashcardId },
          repository,
        )
        if (isErr(result)) {
          const { body, status } = toHttpErrorResponse(result.error)
          set.status = status
          return body
        }
        return { archived: true as const }
      },
      {
        detail: { tags: ['Collections'] },
        params: flashcardParamsSchema,
        response: { 200: t.Object({ archived: t.Literal(true) }), ...errorStatuses },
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
