import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { isOk } from '@twincam/core/result'
import { db } from '@twincam/infra-database/client'
import {
  collections,
  flashcards,
  organizations,
  studyAnswers,
  studySessions,
  users,
} from '@twincam/infra-database/schema'
import { WORKSPACE_RUNTIME_ROLE, withWorkspaceTransaction } from '@twincam/infra-database/workspace'
import { eq, inArray, sql } from 'drizzle-orm'

import { requirePostgres } from '../../test/postgres'
import { createDrizzleCollectionsRepository } from './repository'

const createdOrganizationIds: string[] = []
const userId = `user_${crypto.randomUUID()}`
const otherUserId = `user_${crypto.randomUUID()}`

const createOrganization = async (): Promise<string> => {
  const id = `org_${crypto.randomUUID()}`
  await db.insert(organizations).values({ id, name: `Workspace ${id}`, slug: id })
  createdOrganizationIds.push(id)
  return id
}

const createCollection = (organizationId: string, name = 'Harry Potter') =>
  createDrizzleCollectionsRepository(organizationId).createCollection({
    collectionId: `collection_${crypto.randomUUID()}`,
    createdByUserId: userId,
    description: null,
    language: null,
    name,
  })

const createFlashcard = (organizationId: string, collectionId: string, front: string) =>
  createDrizzleCollectionsRepository(organizationId).createFlashcard({
    collectionId,
    back: 'Alvo Dumbledore.',
    flashcardId: `flashcard_${crypto.randomUUID()}`,
    front,
  })

const recordAnswers = (
  organizationId: string,
  collectionId: string,
  answeredBy: string,
  answers: Array<{ answeredAt: Date; flashcardId: string; rating: 'correct' | 'review' }>,
) =>
  withWorkspaceTransaction(organizationId, async (tx) => {
    const sessionId = `session_${crypto.randomUUID()}`
    await tx.insert(studySessions).values({
      cardIds: answers.map((answer) => answer.flashcardId),
      collectionId,
      id: sessionId,
      organizationId,
      userId: answeredBy,
    })
    await tx.insert(studyAnswers).values(
      answers.map((answer) => ({
        ...answer,
        collectionId,
        id: `answer_${crypto.randomUUID()}`,
        organizationId,
        sessionId,
      })),
    )
  })

const listSummaries = async (organizationId: string, viewerUserId = userId) => {
  const page = await createDrizzleCollectionsRepository(organizationId).listCollections({
    filter: {},
    viewerUserId,
  })
  if (!isOk(page)) throw new Error('Expected the collection list to load')
  return page.value.items
}

const failureText = (error: unknown): string => {
  const messages: string[] = []
  let current: unknown = error
  while (current instanceof Error) {
    messages.push(current.message)
    current = current.cause
  }
  return messages.join(' | ')
}

const rejectionOf = (operation: Promise<unknown>): Promise<unknown> =>
  operation.then(
    () => null,
    (error: unknown) => error,
  )

beforeAll(async () => {
  await requirePostgres(['collections', 'flashcards'])
  await db.insert(users).values([
    { email: `${userId}@twincam.test`, id: userId, name: 'Integration Actor' },
    { email: `${otherUserId}@twincam.test`, id: otherUserId, name: 'Other Member' },
  ])
})

afterAll(async () => {
  for (const organizationId of createdOrganizationIds) {
    await db.delete(organizations).where(eq(organizations.id, organizationId))
  }
  await db.delete(users).where(inArray(users.id, [userId, otherUserId]))
})

describe('collections tenant isolation', () => {
  test('a workspace reads only its collections and flashcards', async () => {
    const first = await createOrganization()
    const second = await createOrganization()
    const firstCollection = await createCollection(first)
    const secondCollection = await createCollection(second)
    await createFlashcard(first, firstCollection.id, 'Quem dirige Hogwarts?')
    await createFlashcard(second, secondCollection.id, 'Qual feitiço desarma um oponente?')

    const firstPage = await createDrizzleCollectionsRepository(first).listFlashcards({
      collectionId: firstCollection.id,
      filter: {},
    })
    const secondPage = await createDrizzleCollectionsRepository(second).listFlashcards({
      collectionId: secondCollection.id,
      filter: {},
    })

    expect(isOk(firstPage) && firstPage.value.items.map((item) => item.front)).toEqual([
      'Quem dirige Hogwarts?',
    ])
    expect(isOk(secondPage) && secondPage.value.items.map((item) => item.front)).toEqual([
      'Qual feitiço desarma um oponente?',
    ])
    expect(
      await createDrizzleCollectionsRepository(first).listFlashcards({
        collectionId: secondCollection.id,
        filter: {},
      }),
    ).toMatchObject({ ok: false, error: { kind: 'not_found' } })
  })

  test('a workspace neither edits nor archives another workspace collection or flashcard', async () => {
    const owner = await createOrganization()
    const stranger = await createOrganization()
    const collection = await createCollection(owner)
    const card = await createFlashcard(owner, collection.id, 'Quem dirige Hogwarts?')
    if (!isOk(card)) throw new Error('Expected the flashcard to be created')
    const strangerRepository = createDrizzleCollectionsRepository(stranger)
    const flashcard = { collectionId: collection.id, flashcardId: card.value.id }

    expect(
      await strangerRepository.updateCollection({ collectionId: collection.id, name: 'Invadida' }),
    ).toMatchObject({ ok: false, error: { kind: 'not_found' } })
    expect(await strangerRepository.archiveCollection(collection.id)).toMatchObject({
      ok: false,
      error: { kind: 'not_found' },
    })
    expect(
      await strangerRepository.updateFlashcard({ ...flashcard, front: 'Invadido' }),
    ).toMatchObject({ ok: false, error: { kind: 'not_found' } })
    expect(await strangerRepository.archiveFlashcard(flashcard)).toMatchObject({
      ok: false,
      error: { kind: 'not_found' },
    })

    const page = await createDrizzleCollectionsRepository(owner).listFlashcards({
      collectionId: collection.id,
      filter: {},
    })
    expect(isOk(page) && page.value.items.map((item) => item.front)).toEqual([
      'Quem dirige Hogwarts?',
    ])
    expect((await listSummaries(owner)).map((item) => item.name)).toEqual(['Harry Potter'])
  })

  test('WITH CHECK refuses another workspace id and the composite key refuses cross-workspace links', async () => {
    const owner = await createOrganization()
    const stranger = await createOrganization()
    const ownerCollection = await createCollection(owner)
    const strangerCollection = await createCollection(stranger)

    const wrongTenantWrite = await rejectionOf(
      withWorkspaceTransaction(owner, (tx) =>
        tx.insert(collections).values({
          id: `collection_${crypto.randomUUID()}`,
          name: 'Escrita cruzada',
          organizationId: stranger,
        }),
      ),
    )
    expect(failureText(wrongTenantWrite)).toMatch(/row-level security/i)

    const wrongCollectionLink = await rejectionOf(
      withWorkspaceTransaction(owner, (tx) =>
        tx.insert(flashcards).values({
          collectionId: strangerCollection.id,
          back: 'Expelliarmus.',
          id: `flashcard_${crypto.randomUUID()}`,
          organizationId: owner,
          front: 'Qual feitiço desarma um oponente?',
        }),
      ),
    )
    expect(failureText(wrongCollectionLink)).toMatch(/flashcards_organization_collection_fk/i)
    expect(ownerCollection.id).toBeTruthy()
  })

  test('database constraints reject blank content even when validation is bypassed', async () => {
    const organizationId = await createOrganization()
    const collection = await createCollection(organizationId)

    const invalidCollectionName = await rejectionOf(
      withWorkspaceTransaction(organizationId, (tx) =>
        tx.insert(collections).values({
          id: `collection_${crypto.randomUUID()}`,
          name: '   ',
          organizationId,
        }),
      ),
    )
    expect(failureText(invalidCollectionName)).toMatch(/collections_name_nonblank_check/i)

    const invalidDescription = await rejectionOf(
      withWorkspaceTransaction(organizationId, (tx) =>
        tx.insert(collections).values({
          description: '  ',
          id: `collection_${crypto.randomUUID()}`,
          name: 'Descrição inválida',
          organizationId,
        }),
      ),
    )
    expect(failureText(invalidDescription)).toMatch(/collections_description_nonblank_check/i)

    for (const [front, back, notes, constraint] of [
      ['  ', 'resposta', null, 'flashcards_front_nonblank_check'],
      ['pergunta', '  ', null, 'flashcards_back_nonblank_check'],
      ['pergunta', 'resposta', '  ', 'flashcards_notes_nonblank_check'],
    ] as const) {
      const invalidCard = await rejectionOf(
        withWorkspaceTransaction(organizationId, (tx) =>
          tx.insert(flashcards).values({
            collectionId: collection.id,
            back,
            notes,
            id: `flashcard_${crypto.randomUUID()}`,
            organizationId,
            front,
          }),
        ),
      )
      expect(failureText(invalidCard)).toMatch(new RegExp(constraint, 'i'))
    }
  })

  test('without workspace context the tables return no rows', async () => {
    const organizationId = await createOrganization()
    const collection = await createCollection(organizationId)
    await createFlashcard(organizationId, collection.id, 'Quem dirige Hogwarts?')

    const visible = await db.transaction(async (tx) => {
      await tx.execute(sql`set local role ${sql.raw(WORKSPACE_RUNTIME_ROLE)}`)
      const visibleCollections = await tx.select({ id: collections.id }).from(collections)
      const visibleFlashcards = await tx.select({ id: flashcards.id }).from(flashcards)
      return { collections: visibleCollections, flashcards: visibleFlashcards }
    })

    expect(visible).toEqual({ collections: [], flashcards: [] })
  })

  test('rollback removes the collection and its flashcard and clears workspace context', async () => {
    const organizationId = await createOrganization()
    const collectionId = `collection_${crypto.randomUUID()}`

    const failed = withWorkspaceTransaction(organizationId, async (tx) => {
      await tx.insert(collections).values({
        id: collectionId,
        name: 'Revertida',
        organizationId,
      })
      await tx.insert(flashcards).values({
        collectionId,
        back: 'Alvo Dumbledore.',
        id: `flashcard_${crypto.randomUUID()}`,
        organizationId,
        front: 'Quem é o diretor de Hogwarts?',
      })
      throw new Error('deliberate failure inside workspace transaction')
    })

    await expect(failed).rejects.toThrow('deliberate failure inside workspace transaction')

    const collectionsPage = await createDrizzleCollectionsRepository(
      organizationId,
    ).listCollections({ filter: {}, viewerUserId: userId })
    expect(isOk(collectionsPage) && collectionsPage.value.items).toEqual([])

    const visibleCards = await withWorkspaceTransaction(organizationId, (tx) =>
      tx
        .select({ id: flashcards.id })
        .from(flashcards)
        .where(eq(flashcards.collectionId, collectionId)),
    )
    expect(visibleCards).toEqual([])

    const session = (await db.execute(
      sql`select current_user as role, nullif(current_setting('app.workspace_id', true), '') as workspace_id`,
    )) as Array<{ role: string; workspace_id: string | null }>
    expect(session[0]?.workspace_id).toBeNull()
    expect(session[0]?.role).not.toBe(WORKSPACE_RUNTIME_ROLE)
  })
})

describe('collection archive', () => {
  test('archiving a collection archives its flashcards and hides both', async () => {
    const organizationId = await createOrganization()
    const collection = await createCollection(organizationId)
    const kept = await createCollection(organizationId, 'Mantida')
    await createFlashcard(organizationId, collection.id, 'Quem dirige Hogwarts?')
    await createFlashcard(organizationId, kept.id, 'Qual feitiço desarma?')
    const repository = createDrizzleCollectionsRepository(organizationId)

    expect(await repository.archiveCollection(collection.id)).toEqual({
      ok: true,
      value: undefined,
    })

    expect((await listSummaries(organizationId)).map((item) => item.id)).toEqual([kept.id])
    const archivedCards = await withWorkspaceTransaction(organizationId, (tx) =>
      tx
        .select({ archivedAt: flashcards.archivedAt, collectionId: flashcards.collectionId })
        .from(flashcards)
        .where(eq(flashcards.organizationId, organizationId)),
    )
    expect(
      archivedCards.map((card) => [card.collectionId, card.archivedAt !== null]).sort(),
    ).toEqual(
      [
        [collection.id, true],
        [kept.id, false],
      ].sort(),
    )
    expect(await repository.archiveCollection(collection.id)).toMatchObject({
      ok: false,
      error: { kind: 'not_found' },
    })
  })
})

describe('collection list stats', () => {
  test('counts active cards and measures only the viewer answers', async () => {
    const organizationId = await createOrganization()
    const collection = await createCollection(organizationId)
    const idle = await createCollection(organizationId, 'Sem estudo')
    const cards = await Promise.all(
      ['Quem dirige Hogwarts?', 'Qual feitiço desarma?', 'Quem é o guardião das chaves?'].map(
        (front) => createFlashcard(organizationId, collection.id, front),
      ),
    )
    const [first, second, archived] = cards.map((card) => {
      if (!isOk(card)) throw new Error('Expected the flashcard to be created')
      return card.value
    })
    if (!first || !second || !archived) throw new Error('Expected three flashcards')
    await createDrizzleCollectionsRepository(organizationId).archiveFlashcard({
      collectionId: collection.id,
      flashcardId: archived.id,
    })

    const lastAnswer = new Date('2026-09-24T18:00:00.000Z')
    await recordAnswers(organizationId, collection.id, userId, [
      {
        answeredAt: new Date('2026-09-20T10:00:00.000Z'),
        flashcardId: first.id,
        rating: 'correct',
      },
      {
        answeredAt: new Date('2026-09-20T10:01:00.000Z'),
        flashcardId: second.id,
        rating: 'correct',
      },
      { answeredAt: lastAnswer, flashcardId: archived.id, rating: 'review' },
    ])
    // Another member's answers belong to their progress, not to the viewer's.
    await recordAnswers(organizationId, collection.id, otherUserId, [
      { answeredAt: new Date('2026-09-25T09:00:00.000Z'), flashcardId: first.id, rating: 'review' },
    ])

    const summaries = await listSummaries(organizationId)

    expect(summaries.find((item) => item.id === collection.id)?.stats).toEqual({
      accuracy: 67,
      flashcardCount: 2,
      lastStudiedAt: lastAnswer.toISOString(),
    })
    expect(summaries.find((item) => item.id === idle.id)?.stats).toEqual({
      accuracy: null,
      flashcardCount: 0,
      lastStudiedAt: null,
    })
    expect(
      (await listSummaries(organizationId, otherUserId)).find((item) => item.id === collection.id)
        ?.stats,
    ).toEqual({
      accuracy: 0,
      flashcardCount: 2,
      lastStudiedAt: '2026-09-25T09:00:00.000Z',
    })
  })

  test('another workspace answers and cards never reach the stats', async () => {
    const first = await createOrganization()
    const second = await createOrganization()
    const firstCollection = await createCollection(first)
    const secondCollection = await createCollection(second)
    const secondCard = await createFlashcard(second, secondCollection.id, 'Qual é a casa do Harry?')
    if (!isOk(secondCard)) throw new Error('Expected the flashcard to be created')
    await recordAnswers(second, secondCollection.id, userId, [
      { answeredAt: new Date(), flashcardId: secondCard.value.id, rating: 'correct' },
    ])

    const summaries = await listSummaries(first)

    expect(summaries.map((item) => item.id)).toEqual([firstCollection.id])
    expect(summaries[0]?.stats).toEqual({ accuracy: null, flashcardCount: 0, lastStudiedAt: null })
  })
})
