import {
  collectionDescriptionRule,
  collectionNameRule,
  flashcardExampleRule,
  flashcardTextRule,
} from '@twincam/core/collections'
import { createInsertSchema } from 'drizzle-zod'

import { collections, flashcards } from '../schema'

export const collectionInsertSchema = createInsertSchema(collections, {
  color: (schema) => schema,
  name: (schema) => schema.trim().min(collectionNameRule.min),
  description: (schema) => schema.max(collectionDescriptionRule.max),
})

export const flashcardInsertSchema = createInsertSchema(flashcards, {
  portuguese: (schema) => schema.trim().min(flashcardTextRule.min),
  english: (schema) => schema.trim().min(flashcardTextRule.min),
  example: (schema) => schema.max(flashcardExampleRule.max),
})
