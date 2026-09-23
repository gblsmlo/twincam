import { z } from 'zod'

export const flashcardsSearchSchema = z
  .object({
    collectionId: z.string().min(1).optional(),
  })
  .catch({})

export type FlashcardsSearch = z.infer<typeof flashcardsSearchSchema>
