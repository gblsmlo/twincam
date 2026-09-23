import { Buffer } from 'node:buffer'

import {
  type CollectionListQuery,
  type CollectionsRepository,
  type CreateCollectionInput,
  type CreateFlashcardInput,
  type FlashcardListQuery,
  collectionErrorCodes,
} from '@twincam/core/collections'
import { notFoundError, validationError } from '@twincam/core/errors'
import { err, ok } from '@twincam/core/result'
import type { WorkspaceTx } from '@twincam/infra-database/client'
import { collections, flashcards } from '@twincam/infra-database/schema'
import {
  collectionInsertSchema,
  flashcardInsertSchema,
} from '@twincam/infra-database/schemas/collections'
import { and, desc, eq, ilike, or, sql } from 'drizzle-orm'

import {
  collectionSelect,
  flashcardSelect,
  mapCollection,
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
  'createCollection' | 'createFlashcard' | 'listCollections' | 'listFlashcards'
>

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
        and(eq(collections.organizationId, organizationId), eq(collections.id, input.collectionId)),
      )
      .for('share')

    if (!collection) {
      return err(
        notFoundError(collectionErrorCodes.notFound, 'A coleção não existe nesta organização.'),
      )
    }

    const values = flashcardInsertSchema.parse({
      collectionId: input.collectionId,
      english: input.english,
      example: input.example?.trim() || null,
      id: input.flashcardId,
      organizationId,
      portuguese: input.portuguese,
    })

    const [row] = await tx.insert(flashcards).values(values).returning(flashcardSelect)
    if (!row) throw new Error('Flashcard insert did not return a row')
    return ok(mapFlashcard(row))
  },

  listCollections: async (filter: CollectionListQuery) => {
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
    return ok({
      items: page.map(mapCollection),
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
      .where(and(eq(collections.organizationId, organizationId), eq(collections.id, collectionId)))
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
})
