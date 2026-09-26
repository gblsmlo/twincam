import { Buffer } from 'node:buffer'

import {
  type CollectionListQuery,
  type CollectionsRepository,
  type CreateCollectionInput,
  type CreateFlashcardInput,
  type FlashcardListQuery,
  type UpdateCollectionInput,
  type UpdateFlashcardInput,
  collectionErrorCodes,
} from '@twincam/core/collections'
import { notFoundError, validationError } from '@twincam/core/errors'
import { err, ok } from '@twincam/core/result'
import type { WorkspaceTx } from '@twincam/infra-database/client'
import {
  collections,
  flashcards,
  studyAnswers,
  studySessions,
} from '@twincam/infra-database/schema'
import {
  collectionInsertSchema,
  flashcardInsertSchema,
} from '@twincam/infra-database/schemas/collections'
import { and, desc, eq, ilike, inArray, isNull, max, or, sql } from 'drizzle-orm'

import {
  type CollectionStatsRow,
  collectionSelect,
  flashcardSelect,
  mapCollection,
  mapCollectionSummary,
  mapFlashcard,
} from './collections.mapper'

const PAGE_SIZE = 20

type Cursor = { createdAt: string; id: string }

const encodeCursor = (row: { createdAt: Date; id: string }) =>
  Buffer.from(`${row.createdAt.toISOString()}|${row.id}`, 'utf8').toString('base64url')

const decodeCursor = (value: string): Cursor | null => {
  try {
    const decoded = Buffer.from(value, 'base64url').toString('utf8')
    const separator = decoded.indexOf('|')
    if (separator < 1) return null
    const createdAt = decoded.slice(0, separator)
    const id = decoded.slice(separator + 1)
    if (id.length === 0 || Number.isNaN(Date.parse(createdAt))) return null
    return { createdAt, id }
  } catch {
    return null
  }
}

const escapeLikePattern = (value: string) => value.replace(/[\\%_]/g, (match) => `\\${match}`)

export type CollectionsOperations = Pick<
  CollectionsRepository,
  | 'archiveCollection'
  | 'archiveFlashcard'
  | 'createCollection'
  | 'createFlashcard'
  | 'listCollections'
  | 'listFlashcards'
  | 'updateCollection'
  | 'updateFlashcard'
>

const EMPTY_STATS: CollectionStatsRow = {
  answers: 0,
  correctAnswers: 0,
  flashcardCount: 0,
  lastStudiedAt: null,
}

/** One grouped query per metric for the whole page, never one per collection. */
const loadCollectionStats = async (
  tx: WorkspaceTx,
  organizationId: string,
  collectionIds: string[],
  viewerUserId: string,
): Promise<Map<string, CollectionStatsRow>> => {
  if (collectionIds.length === 0) return new Map()

  const [cardRows, answerRows] = await Promise.all([
    tx
      .select({
        collectionId: flashcards.collectionId,
        flashcardCount: sql<number>`count(*)::int`,
      })
      .from(flashcards)
      .where(
        and(
          eq(flashcards.organizationId, organizationId),
          inArray(flashcards.collectionId, collectionIds),
          isNull(flashcards.archivedAt),
        ),
      )
      .groupBy(flashcards.collectionId),
    tx
      .select({
        answers: sql<number>`count(*)::int`,
        collectionId: studyAnswers.collectionId,
        correctAnswers: sql<number>`count(*) filter (where ${studyAnswers.rating} = 'correct')::int`,
        lastStudiedAt: max(studyAnswers.answeredAt),
      })
      .from(studyAnswers)
      .innerJoin(
        studySessions,
        and(
          eq(studyAnswers.organizationId, studySessions.organizationId),
          eq(studyAnswers.sessionId, studySessions.id),
        ),
      )
      .where(
        and(
          eq(studyAnswers.organizationId, organizationId),
          inArray(studyAnswers.collectionId, collectionIds),
          eq(studySessions.userId, viewerUserId),
        ),
      )
      .groupBy(studyAnswers.collectionId),
  ])

  const stats = new Map<string, CollectionStatsRow>()
  for (const row of cardRows) {
    stats.set(row.collectionId, { ...EMPTY_STATS, flashcardCount: row.flashcardCount })
  }
  for (const row of answerRows) {
    stats.set(row.collectionId, {
      ...(stats.get(row.collectionId) ?? EMPTY_STATS),
      answers: row.answers,
      correctAnswers: row.correctAnswers,
      lastStudiedAt: row.lastStudiedAt,
    })
  }
  return stats
}

export const createCollectionsOperations = (
  tx: WorkspaceTx,
  organizationId: string,
): CollectionsOperations => ({
  createCollection: async (input: CreateCollectionInput) => {
    const values = collectionInsertSchema.parse({
      createdByUserId: input.createdByUserId,
      color: input.color ?? 'gray',
      description: input.description?.trim() || null,
      id: input.collectionId,
      language: input.language,
      name: input.name,
      organizationId,
    })

    const [row] = await tx.insert(collections).values(values).returning(collectionSelect)
    if (!row) throw new Error('Collection insert did not return a row')
    return mapCollection(row)
  },

  createFlashcard: async (input: CreateFlashcardInput) => {
    const [collection] = await tx
      .select({ id: collections.id })
      .from(collections)
      .where(
        and(
          eq(collections.organizationId, organizationId),
          eq(collections.id, input.collectionId),
          isNull(collections.archivedAt),
        ),
      )
      .for('share')

    if (!collection) {
      return err(
        notFoundError(collectionErrorCodes.notFound, 'A coleção não existe nesta organização.'),
      )
    }

    const values = flashcardInsertSchema.parse({
      collectionId: input.collectionId,
      back: input.back,
      notes: input.notes?.trim() || null,
      id: input.flashcardId,
      organizationId,
      front: input.front,
    })

    const [row] = await tx.insert(flashcards).values(values).returning(flashcardSelect)
    if (!row) throw new Error('Flashcard insert did not return a row')
    return ok(mapFlashcard(row))
  },

  listCollections: async ({
    filter,
    viewerUserId,
  }: {
    filter: CollectionListQuery
    viewerUserId: string
  }) => {
    const cursor = filter.cursor ? decodeCursor(filter.cursor) : null
    if (filter.cursor && !cursor) {
      return err(
        validationError(collectionErrorCodes.invalidCursor, 'O cursor da lista é inválido.'),
      )
    }

    const rows = await tx
      .select(collectionSelect)
      .from(collections)
      .where(
        and(
          eq(collections.organizationId, organizationId),
          isNull(collections.archivedAt),
          filter.q
            ? or(
                ilike(collections.name, `%${escapeLikePattern(filter.q)}%`),
                ilike(collections.description, `%${escapeLikePattern(filter.q)}%`),
              )
            : undefined,
          cursor
            ? or(
                sql`${collections.createdAt} < ${cursor.createdAt}::timestamptz`,
                and(
                  sql`${collections.createdAt} = ${cursor.createdAt}::timestamptz`,
                  sql`${collections.id} < ${cursor.id}`,
                ),
              )
            : undefined,
        ),
      )
      .orderBy(desc(collections.createdAt), desc(collections.id))
      .limit(PAGE_SIZE + 1)

    const page = rows.slice(0, PAGE_SIZE)
    const last = page.at(-1)
    const stats = await loadCollectionStats(
      tx,
      organizationId,
      page.map((row) => row.id),
      viewerUserId,
    )
    return ok({
      items: page.map((row) => mapCollectionSummary(row, stats.get(row.id) ?? EMPTY_STATS)),
      nextCursor: rows.length > PAGE_SIZE && last ? encodeCursor(last) : null,
    })
  },

  listFlashcards: async ({
    collectionId,
    filter,
  }: {
    collectionId: string
    filter: FlashcardListQuery
  }) => {
    const [collection] = await tx
      .select({ id: collections.id })
      .from(collections)
      .where(
        and(
          eq(collections.organizationId, organizationId),
          eq(collections.id, collectionId),
          isNull(collections.archivedAt),
        ),
      )
      .for('share')

    if (!collection) {
      return err(
        notFoundError(collectionErrorCodes.notFound, 'A coleção não existe nesta organização.'),
      )
    }

    const cursor = filter.cursor ? decodeCursor(filter.cursor) : null
    if (filter.cursor && !cursor) {
      return err(
        validationError(collectionErrorCodes.invalidCursor, 'O cursor da lista é inválido.'),
      )
    }

    const rows = await tx
      .select(flashcardSelect)
      .from(flashcards)
      .where(
        and(
          eq(flashcards.organizationId, organizationId),
          eq(flashcards.collectionId, collectionId),
          isNull(flashcards.archivedAt),
          cursor
            ? or(
                sql`${flashcards.createdAt} < ${cursor.createdAt}::timestamptz`,
                and(
                  sql`${flashcards.createdAt} = ${cursor.createdAt}::timestamptz`,
                  sql`${flashcards.id} < ${cursor.id}`,
                ),
              )
            : undefined,
        ),
      )
      .orderBy(desc(flashcards.createdAt), desc(flashcards.id))
      .limit(PAGE_SIZE + 1)

    const page = rows.slice(0, PAGE_SIZE)
    const last = page.at(-1)
    return ok({
      items: page.map(mapFlashcard),
      nextCursor: rows.length > PAGE_SIZE && last ? encodeCursor(last) : null,
    })
  },

  updateCollection: async ({ collectionId, ...fields }: UpdateCollectionInput) => {
    const [row] = await tx
      .update(collections)
      .set({ ...fields, updatedAt: new Date() })
      .where(
        and(
          eq(collections.organizationId, organizationId),
          eq(collections.id, collectionId),
          isNull(collections.archivedAt),
        ),
      )
      .returning(collectionSelect)
    if (!row) {
      return err(
        notFoundError(collectionErrorCodes.notFound, 'A coleção não existe nesta organização.'),
      )
    }
    return ok(mapCollection(row))
  },

  archiveCollection: async (collectionId: string) => {
    const archivedAt = new Date()
    const [row] = await tx
      .update(collections)
      .set({ archivedAt, updatedAt: archivedAt })
      .where(
        and(
          eq(collections.organizationId, organizationId),
          eq(collections.id, collectionId),
          isNull(collections.archivedAt),
        ),
      )
      .returning({ id: collections.id })
    if (!row) {
      return err(
        notFoundError(collectionErrorCodes.notFound, 'A coleção não existe nesta organização.'),
      )
    }
    await tx
      .update(flashcards)
      .set({ archivedAt })
      .where(
        and(
          eq(flashcards.organizationId, organizationId),
          eq(flashcards.collectionId, collectionId),
          isNull(flashcards.archivedAt),
        ),
      )
    return ok(undefined)
  },

  updateFlashcard: async ({ collectionId, flashcardId, ...fields }: UpdateFlashcardInput) => {
    const [collection] = await tx
      .select({ id: collections.id })
      .from(collections)
      .where(
        and(
          eq(collections.organizationId, organizationId),
          eq(collections.id, collectionId),
          isNull(collections.archivedAt),
        ),
      )
      .limit(1)
    if (!collection) {
      return err(
        notFoundError(collectionErrorCodes.notFound, 'A coleção não existe nesta organização.'),
      )
    }
    const [row] = await tx
      .update(flashcards)
      .set(fields)
      .where(
        and(
          eq(flashcards.organizationId, organizationId),
          eq(flashcards.collectionId, collectionId),
          eq(flashcards.id, flashcardId),
          isNull(flashcards.archivedAt),
        ),
      )
      .returning(flashcardSelect)
    if (!row) {
      return err(
        notFoundError(collectionErrorCodes.flashcardNotFound, 'O cartão não existe nesta coleção.'),
      )
    }
    return ok(mapFlashcard(row))
  },

  archiveFlashcard: async ({
    collectionId,
    flashcardId,
  }: {
    collectionId: string
    flashcardId: string
  }) => {
    const [collection] = await tx
      .select({ id: collections.id })
      .from(collections)
      .where(
        and(
          eq(collections.organizationId, organizationId),
          eq(collections.id, collectionId),
          isNull(collections.archivedAt),
        ),
      )
      .limit(1)
    if (!collection) {
      return err(
        notFoundError(collectionErrorCodes.notFound, 'A coleção não existe nesta organização.'),
      )
    }
    const [row] = await tx
      .update(flashcards)
      .set({ archivedAt: new Date() })
      .where(
        and(
          eq(flashcards.organizationId, organizationId),
          eq(flashcards.collectionId, collectionId),
          eq(flashcards.id, flashcardId),
          isNull(flashcards.archivedAt),
        ),
      )
      .returning({ id: flashcards.id })
    if (!row) {
      return err(
        notFoundError(collectionErrorCodes.flashcardNotFound, 'O cartão não existe nesta coleção.'),
      )
    }
    return ok(undefined)
  },
})
