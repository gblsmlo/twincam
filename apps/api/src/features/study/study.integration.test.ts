import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { isOk } from '@twincam/core/result'
import type { StudyAnswerRating, StudyProgress } from '@twincam/core/study'
import { db } from '@twincam/infra-database/client'
import {
  organizations,
  studyAchievements,
  studySessions,
  users,
} from '@twincam/infra-database/schema'
import { WORKSPACE_RUNTIME_ROLE, withWorkspaceTransaction } from '@twincam/infra-database/workspace'
import { eq, inArray, sql } from 'drizzle-orm'

import { requirePostgres } from '../../test/postgres'
import { createDrizzleCollectionsRepository } from '../collections/repository'
import { createDrizzleStudyRepository } from './repository'

const createdOrganizationIds: string[] = []
const userId = `user_${crypto.randomUUID()}`

const createOrganization = async (): Promise<string> => {
  const id = `org_${crypto.randomUUID()}`
  await db.insert(organizations).values({ id, name: `Workspace ${id}`, slug: id })
  createdOrganizationIds.push(id)
  return id
}

/** A collection with `size` cards, in creation order. */
const createCollection = async (organizationId: string, size: number) => {
  const repository = createDrizzleCollectionsRepository(organizationId)
  const collection = await repository.createCollection({
    collectionId: `collection_${crypto.randomUUID()}`,
    createdByUserId: userId,
    description: null,
    language: null,
    name: 'Harry Potter',
  })
  for (let index = 0; index < size; index += 1) {
    const card = await repository.createFlashcard({
      back: `Resposta ${index}`,
      collectionId: collection.id,
      flashcardId: `flashcard_${crypto.randomUUID()}`,
      front: `Pergunta ${index}`,
    })
    if (!isOk(card)) throw new Error('Expected the flashcard to be created')
  }
  return collection
}

/** Starts a session over the whole collection and answers every card with `ratings`, in order. */
const completeSession = async (
  organizationId: string,
  collectionId: string,
  ratings: StudyAnswerRating[],
) => {
  const repository = createDrizzleStudyRepository(organizationId)
  const sessionId = `session_${crypto.randomUUID()}`
  const started = await repository.startSession({ collectionId, sessionId, userId })
  if (!isOk(started)) throw new Error('Expected the session to start')
  let session = started.value
  for (const [index, card] of started.value.cards.entries()) {
    const answered = await repository.answerCard({
      flashcardId: card.flashcardId,
      rating: ratings[index] ?? 'correct',
      sessionId,
      userId,
    })
    if (!isOk(answered)) throw new Error('Expected the answer to be recorded')
    session = answered.value
  }
  return session
}

const progressOf = async (organizationId: string): Promise<StudyProgress> => {
  const progress = await createDrizzleStudyRepository(organizationId).getProgress({ userId })
  if (!isOk(progress)) throw new Error('Expected the progress to load')
  return progress.value
}

const unlocked = (progress: StudyProgress) =>
  progress.achievements.filter((item) => item.unlockedAt !== null).map((item) => item.key)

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
  await requirePostgres(['study_sessions', 'study_answers', 'study_achievements'])
  await db
    .insert(users)
    .values({ email: `${userId}@twincam.test`, id: userId, name: 'Integration Actor' })
})

afterAll(async () => {
  for (const organizationId of createdOrganizationIds) {
    await db.delete(organizations).where(eq(organizations.id, organizationId))
  }
  await db.delete(users).where(inArray(users.id, [userId]))
})

describe('study progress', () => {
  test('a completed session earns 10 XP per correct answer and unlocks the first session', async () => {
    const organizationId = await createOrganization()
    const collection = await createCollection(organizationId, 3)

    const session = await completeSession(organizationId, collection.id, [
      'correct',
      'correct',
      'review',
    ])

    expect(session).toMatchObject({ status: 'completed', xpEarned: 20 })
    const progress = await progressOf(organizationId)
    expect(progress).toMatchObject({
      averageAccuracy: 67,
      cardsStudied: 3,
      completedSessions: 1,
      currentStreak: 1,
      level: 1,
      totalXp: 20,
      xpIntoLevel: 20,
      xpToNextLevel: 230,
    })
    expect(unlocked(progress)).toEqual(['first_session'])
  })

  test('90% accuracy over at least ten cards unlocks accuracy_90, and XP past 250 raises the level', async () => {
    const organizationId = await createOrganization()
    const collection = await createCollection(organizationId, 10)

    await completeSession(organizationId, collection.id, Array(10).fill('correct'))
    await completeSession(organizationId, collection.id, Array(10).fill('correct'))

    const progress = await progressOf(organizationId)
    expect(progress).toMatchObject({ level: 1, totalXp: 200 })
    expect(unlocked(progress)).toEqual(['first_session', 'accuracy_90'])

    await completeSession(organizationId, collection.id, Array(10).fill('correct'))
    expect(await progressOf(organizationId)).toMatchObject({
      level: 2,
      totalXp: 300,
      xpIntoLevel: 50,
    })
    // Thirty answers, each in its own workspace transaction.
  }, 30_000)

  test('five consecutive days of completed sessions unlock streak_5', async () => {
    const organizationId = await createOrganization()
    const collection = await createCollection(organizationId, 1)
    const day = 24 * 60 * 60 * 1000
    await withWorkspaceTransaction(organizationId, (tx) =>
      tx.insert(studySessions).values(
        [1, 2, 3, 4].map((daysAgo) => ({
          cardIds: [`flashcard_${crypto.randomUUID()}`],
          collectionId: collection.id,
          completedAt: new Date(Date.now() - daysAgo * day),
          id: `session_${crypto.randomUUID()}`,
          organizationId,
          status: 'completed',
          userId,
        })),
      ),
    )

    await completeSession(organizationId, collection.id, ['review'])

    const progress = await progressOf(organizationId)
    expect(progress.currentStreak).toBe(5)
    expect(unlocked(progress)).toEqual(['first_session', 'streak_5'])
  })
})

describe('study achievements tenant isolation', () => {
  test('an achievement unlocked in one workspace is not seen from another', async () => {
    const first = await createOrganization()
    const second = await createOrganization()
    const collection = await createCollection(first, 1)

    await completeSession(first, collection.id, ['correct'])

    expect(unlocked(await progressOf(first))).toEqual(['first_session'])
    expect(await progressOf(second)).toMatchObject({ completedSessions: 0, totalXp: 0 })
    expect(unlocked(await progressOf(second))).toEqual([])
  })

  test('WITH CHECK refuses an achievement for another workspace', async () => {
    const owner = await createOrganization()
    const stranger = await createOrganization()

    const wrongTenantWrite = await rejectionOf(
      withWorkspaceTransaction(owner, (tx) =>
        tx.insert(studyAchievements).values({
          id: crypto.randomUUID(),
          key: 'first_session',
          organizationId: stranger,
          userId,
        }),
      ),
    )
    expect(failureText(wrongTenantWrite)).toMatch(/row-level security/i)
  })

  test('without workspace context no achievement is visible', async () => {
    const organizationId = await createOrganization()
    const collection = await createCollection(organizationId, 1)
    await completeSession(organizationId, collection.id, ['correct'])

    const visible = await db.transaction(async (tx) => {
      await tx.execute(sql`set local role ${sql.raw(WORKSPACE_RUNTIME_ROLE)}`)
      return tx.select({ id: studyAchievements.id }).from(studyAchievements)
    })

    expect(visible).toEqual([])
  })

  test('rollback removes an achievement written inside the failed transaction', async () => {
    const organizationId = await createOrganization()

    const failed = withWorkspaceTransaction(organizationId, async (tx) => {
      await tx.insert(studyAchievements).values({
        id: crypto.randomUUID(),
        key: 'first_session',
        organizationId,
        userId,
      })
      throw new Error('deliberate failure inside workspace transaction')
    })

    await expect(failed).rejects.toThrow('deliberate failure inside workspace transaction')
    expect(unlocked(await progressOf(organizationId))).toEqual([])
  })
})
