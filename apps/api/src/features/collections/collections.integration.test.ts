import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { isOk } from '@twincam/core/result'
import { db } from '@twincam/infra-database/client'
import { collections, flashcards, organizations, users } from '@twincam/infra-database/schema'
import { WORKSPACE_RUNTIME_ROLE, withWorkspaceTransaction } from '@twincam/infra-database/workspace'
import { eq, sql } from 'drizzle-orm'

import { requirePostgres } from '../../test/postgres'
import { createDrizzleCollectionsRepository } from './repository'

const createdOrganizationIds: string[] = []
const userId = `user_${crypto.randomUUID()}`

const createOrganization = async (): Promise<string> => {
  const id = `org_${crypto.randomUUID()}`
  await db.insert(organizations).values({ id, name: `Workspace ${id}`, slug: id })
  createdOrganizationIds.push(id)
  return id
}

const createCollection = (organizationId: string, name = 'Inglês essencial') =>
  createDrizzleCollectionsRepository(organizationId).createCollection({
    collectionId: `collection_${crypto.randomUUID()}`,
    createdByUserId: userId,
    description: null,
    name,
  })

const createFlashcard = (organizationId: string, collectionId: string, portuguese: string) =>
  createDrizzleCollectionsRepository(organizationId).createFlashcard({
    collectionId,
    english: 'good morning',
    flashcardId: `flashcard_${crypto.randomUUID()}`,
    portuguese,
  })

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
  await db.insert(users).values({
    email: `${userId}@twincam.test`,
    id: userId,
    name: 'Integration Actor',
  })
})

afterAll(async () => {
  for (const organizationId of createdOrganizationIds) {
    await db.delete(organizations).where(eq(organizations.id, organizationId))
  }
  await db.delete(users).where(eq(users.id, userId))
})

describe('collections tenant isolation', () => {
  test('a workspace reads only its collections and flashcards', async () => {
    const first = await createOrganization()
    const second = await createOrganization()
    const firstCollection = await createCollection(first)
    const secondCollection = await createCollection(second)
    await createFlashcard(first, firstCollection.id, 'bom dia')
    await createFlashcard(second, secondCollection.id, 'boa noite')

    const firstPage = await createDrizzleCollectionsRepository(first).listFlashcards({
      collectionId: firstCollection.id,
      filter: {},
    })
    const secondPage = await createDrizzleCollectionsRepository(second).listFlashcards({
      collectionId: secondCollection.id,
      filter: {},
    })

    expect(isOk(firstPage) && firstPage.value.items.map((item) => item.portuguese)).toEqual([
      'bom dia',
    ])
    expect(isOk(secondPage) && secondPage.value.items.map((item) => item.portuguese)).toEqual([
      'boa noite',
    ])
    expect(
      await createDrizzleCollectionsRepository(first).listFlashcards({
        collectionId: secondCollection.id,
        filter: {},
      }),
    ).toMatchObject({ ok: false, error: { kind: 'not_found' } })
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
          english: 'good night',
          id: `flashcard_${crypto.randomUUID()}`,
          organizationId: owner,
          portuguese: 'boa noite',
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

    for (const [portuguese, english, example, constraint] of [
      ['  ', 'hello', null, 'flashcards_portuguese_nonblank_check'],
      ['olá', '  ', null, 'flashcards_english_nonblank_check'],
      ['olá', 'hello', '  ', 'flashcards_example_nonblank_check'],
    ] as const) {
      const invalidCard = await rejectionOf(
        withWorkspaceTransaction(organizationId, (tx) =>
          tx.insert(flashcards).values({
            collectionId: collection.id,
            english,
            example,
            id: `flashcard_${crypto.randomUUID()}`,
            organizationId,
            portuguese,
          }),
        ),
      )
      expect(failureText(invalidCard)).toMatch(new RegExp(constraint, 'i'))
    }
  })

  test('without workspace context the tables return no rows', async () => {
    const organizationId = await createOrganization()
    const collection = await createCollection(organizationId)
    await createFlashcard(organizationId, collection.id, 'bom dia')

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
        english: 'thank you',
        id: `flashcard_${crypto.randomUUID()}`,
        organizationId,
        portuguese: 'obrigado',
      })
      throw new Error('deliberate failure inside workspace transaction')
    })

    await expect(failed).rejects.toThrow('deliberate failure inside workspace transaction')

    const collectionsPage = await createDrizzleCollectionsRepository(
      organizationId,
    ).listCollections({})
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
