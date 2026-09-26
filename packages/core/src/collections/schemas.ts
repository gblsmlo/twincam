import { z } from 'zod'

import {
  collectionColors,
  collectionDescriptionRule,
  collectionLanguages,
  collectionNameRule,
  flashcardNotesRule,
  flashcardTextRule,
} from './field-rules'

export const collectionSchema = z
  .object({
    createdAt: z.string().datetime(),
    description: z.string().nullable(),
    id: z.string().min(1),
    color: z.enum(collectionColors),
    language: z.enum(collectionLanguages).nullable(),
    name: z.string().min(collectionNameRule.min).max(collectionNameRule.max),
    updatedAt: z.string().datetime(),
  })
  .strict()

export const flashcardSchema = z
  .object({
    createdAt: z.string().datetime(),
    back: z.string().min(flashcardTextRule.min).max(flashcardTextRule.max),
    notes: z.string().max(flashcardNotesRule.max).nullable(),
    id: z.string().min(1),
    front: z.string().min(flashcardTextRule.min).max(flashcardTextRule.max),
  })
  .strict()

export const createCollectionRequestSchema = z
  .object({
    color: collectionSchema.shape.color.optional(),
    description: z.string().trim().max(collectionDescriptionRule.max).optional(),
    language: collectionSchema.shape.language.optional(),
    name: z.string().trim().min(collectionNameRule.min).max(collectionNameRule.max),
  })
  .strict()

export const createFlashcardRequestSchema = z
  .object({
    back: z.string().trim().min(flashcardTextRule.min).max(flashcardTextRule.max),
    notes: z.string().trim().max(flashcardNotesRule.max).optional(),
    front: z.string().trim().min(flashcardTextRule.min).max(flashcardTextRule.max),
  })
  .strict()

export const updateCollectionRequestSchema = z
  .object({
    color: collectionSchema.shape.color.optional(),
    description: z.string().trim().max(collectionDescriptionRule.max).optional(),
    language: collectionSchema.shape.language.optional(),
    name: z.string().trim().min(collectionNameRule.min).max(collectionNameRule.max).optional(),
  })
  .strict()
  .refine((value) => Object.values(value).some((item) => item !== undefined))

export const updateFlashcardRequestSchema = z
  .object({
    back: z.string().trim().min(flashcardTextRule.min).max(flashcardTextRule.max).optional(),
    notes: z.string().trim().max(flashcardNotesRule.max).optional(),
    front: z.string().trim().min(flashcardTextRule.min).max(flashcardTextRule.max).optional(),
  })
  .strict()
  .refine((value) => Object.values(value).some((item) => item !== undefined))

export const collectionListQuerySchema = z.object({
  cursor: z.string().min(1).optional(),
  q: z.string().trim().min(1).max(collectionDescriptionRule.max).optional(),
})

export const collectionParamsSchema = z
  .object({
    collectionId: z.string().min(1),
  })
  .strict()

export const flashcardParamsSchema = z
  .object({
    collectionId: z.string().min(1),
    flashcardId: z.string().min(1),
  })
  .strict()

/**
 * What the viewer sees on a collection in the list. The card count belongs to
 * the workspace; accuracy and the last answer belong to the viewer, following
 * the per-user progress rules of Decision 024.
 */
export const collectionStatsSchema = z
  .object({
    /** Correct share of the viewer's answers in this collection, 0–100; `null` before the first answer. */
    accuracy: z.number().int().min(0).max(100).nullable(),
    /** Active cards; archived cards are not counted. */
    flashcardCount: z.number().int().nonnegative(),
    /** The viewer's most recent answer in this collection. */
    lastStudiedAt: z.string().datetime().nullable(),
  })
  .strict()

export const collectionSummarySchema = collectionSchema
  .extend({ stats: collectionStatsSchema })
  .strict()

export const collectionListResponseSchema = z
  .object({
    items: z.array(collectionSummarySchema),
    nextCursor: z.string().nullable(),
  })
  .strict()

export const collectionResponseSchema = z
  .object({
    collection: collectionSchema,
  })
  .strict()

export const flashcardListQuerySchema = z.object({
  cursor: z.string().min(1).optional(),
})

export const flashcardListResponseSchema = z
  .object({
    items: z.array(flashcardSchema),
    nextCursor: z.string().nullable(),
  })
  .strict()

export const flashcardResponseSchema = z
  .object({
    flashcard: flashcardSchema,
  })
  .strict()

export const collectionErrorCodes = {
  flashcardNotFound: 'flashcard_not_found',
  invalidCursor: 'collection_invalid_cursor',
  notFound: 'collection_not_found',
} as const

export type Collection = z.infer<typeof collectionSchema>
export type CollectionListQuery = z.infer<typeof collectionListQuerySchema>
export type CollectionListResponse = z.infer<typeof collectionListResponseSchema>
export type CollectionResponse = z.infer<typeof collectionResponseSchema>
export type CollectionStats = z.infer<typeof collectionStatsSchema>
export type CollectionSummary = z.infer<typeof collectionSummarySchema>
export type CreateCollectionRequest = z.infer<typeof createCollectionRequestSchema>
export type CreateFlashcardRequest = z.infer<typeof createFlashcardRequestSchema>
export type Flashcard = z.infer<typeof flashcardSchema>
export type FlashcardListQuery = z.infer<typeof flashcardListQuerySchema>
export type FlashcardListResponse = z.infer<typeof flashcardListResponseSchema>
export type FlashcardResponse = z.infer<typeof flashcardResponseSchema>
export type UpdateCollectionRequest = z.infer<typeof updateCollectionRequestSchema>
export type UpdateFlashcardRequest = z.infer<typeof updateFlashcardRequestSchema>
