import { describe, expect, test } from 'bun:test'
import {
  type Collection,
  type CollectionsRepository,
  type Flashcard,
  collectionErrorCodes,
} from '@twincam/core/collections'
import { notFoundError } from '@twincam/core/errors'
import { err, ok } from '@twincam/core/result'

import type { ActorResolution, ActorResolver } from '../auth'
import { createCollectionsRoutes } from './collections.routes'

const collection = (overrides: Partial<Collection> = {}): Collection => ({
  color: 'blue',
  createdAt: '2026-09-17T12:00:00.000Z',
  description: null,
  id: 'collection-1',
  language: null,
  name: 'Harry Potter',
  updatedAt: '2026-09-17T12:00:00.000Z',
  ...overrides,
})

const flashcard = (overrides: Partial<Flashcard> = {}): Flashcard => ({
  back: 'Alvo Dumbledore.',
  createdAt: '2026-09-17T12:00:00.000Z',
  front: 'Quem dirige Hogwarts?',
  id: 'flashcard-1',
  notes: null,
  ...overrides,
})

const actor: ActorResolver = async (): Promise<ActorResolution> => ({
  ok: true,
  context: {
    organizationId: 'workspace_1',
    organizationName: 'Workspace One',
    organizationSlug: 'workspace-one',
    role: 'member',
    userId: 'user_1',
  },
})

const anonymous: ActorResolver = async () => ({
  ok: false,
  status: 401,
  code: 'unauthenticated',
  message: 'Authentication required.',
})

const collectionMissing = () =>
  err(notFoundError(collectionErrorCodes.notFound, 'A coleção não existe.'))

const flashcardMissing = () =>
  err(notFoundError(collectionErrorCodes.flashcardNotFound, 'O cartão não existe.'))

const unexpected = () => {
  throw new Error('Not exercised by this suite')
}

const repositoryStub = (overrides: Partial<CollectionsRepository> = {}): CollectionsRepository => ({
  archiveCollection: async () => ok(undefined),
  archiveFlashcard: async () => ok(undefined),
  createCollection: unexpected,
  createFlashcard: unexpected,
  listCollections: unexpected,
  listFlashcards: unexpected,
  updateCollection: async (input) => ok(collection({ name: input.name ?? 'Harry Potter' })),
  updateFlashcard: async (input) =>
    ok(flashcard({ front: input.front ?? 'Quem dirige Hogwarts?' })),
  ...overrides,
})

const request = (
  method: 'DELETE' | 'PATCH',
  path: string,
  {
    body,
    bound = [],
    repository = repositoryStub(),
    resolveActor = actor,
  }: {
    body?: unknown
    bound?: string[]
    repository?: CollectionsRepository
    resolveActor?: ActorResolver
  } = {},
) =>
  createCollectionsRoutes({
    createRepository: (organizationId) => {
      bound.push(organizationId)
      return repository
    },
    generateId: () => 'generated-id',
    provisionDefaults: async () => {},
    resolveActor,
  }).handle(
    new Request(`http://localhost${path}`, {
      body: body === undefined ? undefined : JSON.stringify(body),
      headers: { 'content-type': 'application/json' },
      method,
    }),
  )

const invalidRequest = {
  error: { code: 'invalid_request', message: 'Revise os dados enviados e tente novamente.' },
}

describe('collection update', () => {
  test('answers the updated collection, bound to the actor workspace', async () => {
    const bound: string[] = []

    const response = await request('PATCH', '/api/collections/collection-1', {
      body: { name: 'Feitiços' },
      bound,
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ collection: collection({ name: 'Feitiços' }) })
    expect(bound).toEqual(['workspace_1'])
  })

  test('clears the description when it arrives blank', async () => {
    const seen: unknown[] = []
    const repository = repositoryStub({
      updateCollection: async (input) => {
        seen.push(input)
        return ok(collection())
      },
    })

    await request('PATCH', '/api/collections/collection-1', {
      body: { description: '   ' },
      repository,
    })

    expect(seen).toEqual([{ collectionId: 'collection-1', description: null }])
  })

  test('rejects an empty body and an unknown field at the boundary', async () => {
    for (const body of [{}, { archived: true }]) {
      const response = await request('PATCH', '/api/collections/collection-1', { body })

      expect(response.status).toBe(400)
      expect(await response.json()).toEqual(invalidRequest)
    }
  })

  test('maps a collection outside the workspace to 404', async () => {
    const response = await request('PATCH', '/api/collections/collection-2', {
      body: { name: 'Feitiços' },
      repository: repositoryStub({ updateCollection: async () => collectionMissing() }),
    })

    expect(response.status).toBe(404)
    expect(await response.json()).toMatchObject({
      error: { code: collectionErrorCodes.notFound },
    })
  })

  test('refuses an anonymous request before reaching the repository', async () => {
    const bound: string[] = []

    const response = await request('PATCH', '/api/collections/collection-1', {
      body: { name: 'Feitiços' },
      bound,
      resolveActor: anonymous,
    })

    expect(response.status).toBe(401)
    expect(bound).toEqual([])
  })
})

describe('collection archive', () => {
  test('answers archived', async () => {
    const response = await request('DELETE', '/api/collections/collection-1')

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ archived: true })
  })

  test('maps a missing collection to 404', async () => {
    const response = await request('DELETE', '/api/collections/collection-2', {
      repository: repositoryStub({ archiveCollection: async () => collectionMissing() }),
    })

    expect(response.status).toBe(404)
    expect(await response.json()).toMatchObject({
      error: { code: collectionErrorCodes.notFound },
    })
  })
})

describe('flashcard update', () => {
  const path = '/api/collections/collection-1/flashcards/flashcard-1'

  test('answers the updated flashcard', async () => {
    const response = await request('PATCH', path, { body: { front: 'Quem é o diretor?' } })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ flashcard: flashcard({ front: 'Quem é o diretor?' }) })
  })

  test('clears the notes when they arrive blank', async () => {
    const seen: unknown[] = []
    const repository = repositoryStub({
      updateFlashcard: async (input) => {
        seen.push(input)
        return ok(flashcard())
      },
    })

    await request('PATCH', path, { body: { notes: '' }, repository })

    expect(seen).toEqual([
      { collectionId: 'collection-1', flashcardId: 'flashcard-1', notes: null },
    ])
  })

  test('rejects an empty body and a blank face at the boundary', async () => {
    for (const body of [{}, { front: '   ' }]) {
      const response = await request('PATCH', path, { body })

      expect(response.status).toBe(400)
      expect(await response.json()).toEqual(invalidRequest)
    }
  })

  test('maps a flashcard outside the collection to 404', async () => {
    const response = await request('PATCH', path, {
      body: { back: 'Minerva.' },
      repository: repositoryStub({ updateFlashcard: async () => flashcardMissing() }),
    })

    expect(response.status).toBe(404)
    expect(await response.json()).toMatchObject({
      error: { code: collectionErrorCodes.flashcardNotFound },
    })
  })
})

describe('flashcard archive', () => {
  const path = '/api/collections/collection-1/flashcards/flashcard-1'

  test('answers archived', async () => {
    const response = await request('DELETE', path)

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ archived: true })
  })

  test('maps a missing flashcard to 404', async () => {
    const response = await request('DELETE', path, {
      repository: repositoryStub({ archiveFlashcard: async () => flashcardMissing() }),
    })

    expect(response.status).toBe(404)
    expect(await response.json()).toMatchObject({
      error: { code: collectionErrorCodes.flashcardNotFound },
    })
  })
})
