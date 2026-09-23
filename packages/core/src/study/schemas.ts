import { z } from 'zod'

import { flashcardExampleRule, flashcardTextRule } from '../collections'

export const studySessionStatusSchema = z.enum(['active', 'completed', 'abandoned'])
export const studyAnswerRatingSchema = z.enum(['correct', 'review'])

export const studyCardSchema = z.object({
  answer: studyAnswerRatingSchema.nullable(),
  english: z.string().min(flashcardTextRule.min).max(flashcardTextRule.max),
  example: z.string().max(flashcardExampleRule.max).nullable(),
  flashcardId: z.string().min(1),
  portuguese: z.string().min(flashcardTextRule.min).max(flashcardTextRule.max),
})

export const studySessionSchema = z.object({
  cards: z.array(studyCardSchema).min(1),
  collectionId: z.string().min(1),
  completedAt: z.string().datetime().nullable(),
  id: z.string().min(1),
  startedAt: z.string().datetime(),
  status: studySessionStatusSchema,
})

export const startStudySessionRequestSchema = z.object({
  collectionId: z.string().min(1),
  startingFlashcardId: z.string().min(1).optional(),
})

export const studySessionParamsSchema = z.object({ sessionId: z.string().min(1) }).strict()

export const answerStudyCardRequestSchema = z.object({
  flashcardId: z.string().min(1),
  rating: studyAnswerRatingSchema,
})

export const studySessionResponseSchema = z.object({ session: studySessionSchema }).strict()

export const studyErrorCodes = {
  answerConflict: 'study_answer_conflict',
  invalidState: 'study_session_invalid_state',
  notFound: 'study_session_not_found',
  noCards: 'study_collection_has_no_cards',
  cardNotInSession: 'study_card_not_in_session',
} as const

export type StudyAnswerRating = z.infer<typeof studyAnswerRatingSchema>
export type StudySession = z.infer<typeof studySessionSchema>
export type StartStudySessionRequest = z.infer<typeof startStudySessionRequestSchema>
export type AnswerStudyCardRequest = z.infer<typeof answerStudyCardRequestSchema>
