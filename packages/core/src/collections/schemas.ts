import { z } from 'zod'

import {
  collectionColors,
  collectionDescriptionRule,
  collectionNameRule,
  flashcardExampleRule,
  flashcardTextRule,
} from './field-rules'

export const collectionSchema = z
  .object({
    createdAt: z.string().datetime(),
    description: z.string().nullable(),
    id: z.string().min(1),
    color: z.enum(collectionColors),
    name: z.string().min(collectionNameRule.min).max(collectionNameRule.max),
    updatedAt: z.string().datetime(),
  })
  .strict()

export const flashcardSchema = z
  .object({
    createdAt: z.string().datetime(),
    english: z.string().min(flashcardTextRule.min).max(flashcardTextRule.max),
    example: z.string().max(flashcardExampleRule.max).nullable(),
    id: z.string().min(1),
    portuguese: z.string().min(flashcardTextRule.min).max(flashcardTextRule.max),
  })
  .strict()

export const createCollectionRequestSchema = z
  .object({
    color: collectionSchema.shape.color.optional(),
    description: z.string().trim().max(collectionDescriptionRule.max).optional(),
    name: z.string().trim().min(collectionNameRule.min).max(collectionNameRule.max),
  })
  .strict()

export const createFlashcardRequestSchema = z
  .object({
    english: z.string().trim().min(flashcardTextRule.min).max(flashcardTextRule.max),
    example: z.string().trim().max(flashcardExampleRule.max).optional(),
    portuguese: z.string().trim().min(flashcardTextRule.min).max(flashcardTextRule.max),
  })
  .strict()

export const collectionListQuerySchema = z.object({
  cursor: z.string().min(1).optional(),
  q: z.string().trim().min(1).max(collectionDescriptionRule.max).optional(),
})

export const collectionParamsSchema = z
  .object({
    collectionId: z.string().min(1),
  })
  .strict()

export const collectionListResponseSchema = z
  .object({
    items: z.array(collectionSchema),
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
  invalidCursor: 'collection_invalid_cursor',
  notFound: 'collection_not_found',
} as const

export type Collection = z.infer<typeof collectionSchema>
export type CollectionListQuery = z.infer<typeof collectionListQuerySchema>
export type CollectionListResponse = z.infer<typeof collectionListResponseSchema>
export type CollectionResponse = z.infer<typeof collectionResponseSchema>
export type CreateCollectionRequest = z.infer<typeof createCollectionRequestSchema>
export type CreateFlashcardRequest = z.infer<typeof createFlashcardRequestSchema>
export type Flashcard = z.infer<typeof flashcardSchema>
export type FlashcardListQuery = z.infer<typeof flashcardListQuerySchema>
export type FlashcardListResponse = z.infer<typeof flashcardListResponseSchema>
export type FlashcardResponse = z.infer<typeof flashcardResponseSchema>
