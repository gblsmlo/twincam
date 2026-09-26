import type {
  Collection,
  CollectionStats,
  CollectionSummary,
  Flashcard,
} from '@twincam/core/collections'
import { collections, flashcards } from '@twincam/infra-database/schema'

export const collectionSelect = {
  createdAt: collections.createdAt,
  color: collections.color,
  description: collections.description,
  id: collections.id,
  language: collections.language,
  name: collections.name,
  updatedAt: collections.updatedAt,
} as const

export type CollectionRow = Pick<typeof collections.$inferSelect, keyof typeof collectionSelect>

export const mapCollection = (row: CollectionRow): Collection => ({
  createdAt: row.createdAt.toISOString(),
  color: row.color as Collection['color'],
  description: row.description,
  id: row.id,
  language: row.language as Collection['language'],
  name: row.name,
  updatedAt: row.updatedAt.toISOString(),
})

export type CollectionStatsRow = {
  answers: number
  correctAnswers: number
  flashcardCount: number
  lastStudiedAt: Date | null
}

// Rounded like the dashboard's accuracy, so both surfaces agree on a percentage.
const mapCollectionStats = (row: CollectionStatsRow): CollectionStats => ({
  accuracy: row.answers > 0 ? Math.round((row.correctAnswers / row.answers) * 100) : null,
  flashcardCount: row.flashcardCount,
  lastStudiedAt: row.lastStudiedAt?.toISOString() ?? null,
})

export const mapCollectionSummary = (
  row: CollectionRow,
  stats: CollectionStatsRow,
): CollectionSummary => ({ ...mapCollection(row), stats: mapCollectionStats(stats) })

export const flashcardSelect = {
  createdAt: flashcards.createdAt,
  back: flashcards.back,
  notes: flashcards.notes,
  id: flashcards.id,
  front: flashcards.front,
} as const

export type FlashcardRow = Pick<typeof flashcards.$inferSelect, keyof typeof flashcardSelect>

export const mapFlashcard = (row: FlashcardRow): Flashcard => ({
  createdAt: row.createdAt.toISOString(),
  back: row.back,
  notes: row.notes,
  id: row.id,
  front: row.front,
})
