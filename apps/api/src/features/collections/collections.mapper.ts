import type { Collection, Flashcard } from '@twincam/core/collections'
import { collections, flashcards } from '@twincam/infra-database/schema'

export const collectionSelect = {
  createdAt: collections.createdAt,
  color: collections.color,
  description: collections.description,
  id: collections.id,
  name: collections.name,
  updatedAt: collections.updatedAt,
} as const

export type CollectionRow = Pick<typeof collections.$inferSelect, keyof typeof collectionSelect>

export const mapCollection = (row: CollectionRow): Collection => ({
  createdAt: row.createdAt.toISOString(),
  color: row.color as Collection['color'],
  description: row.description,
  id: row.id,
  name: row.name,
  updatedAt: row.updatedAt.toISOString(),
})

export const flashcardSelect = {
  createdAt: flashcards.createdAt,
  english: flashcards.english,
  example: flashcards.example,
  id: flashcards.id,
  portuguese: flashcards.portuguese,
} as const

export type FlashcardRow = Pick<typeof flashcards.$inferSelect, keyof typeof flashcardSelect>

export const mapFlashcard = (row: FlashcardRow): Flashcard => ({
  createdAt: row.createdAt.toISOString(),
  english: row.english,
  example: row.example,
  id: row.id,
  portuguese: row.portuguese,
})
