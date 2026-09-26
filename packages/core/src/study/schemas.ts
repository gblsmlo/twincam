import { z } from 'zod'

import { flashcardNotesRule, flashcardTextRule } from '../collections'
import { cardAnalysisSchema } from '../language-analysis'
import { studyAchievementKeys } from './field-rules'

export const studySessionStatusSchema = z.enum(['active', 'completed', 'abandoned'])
export const studyAnswerRatingSchema = z.enum(['correct', 'review'])
export const studyAchievementKeySchema = z.enum(studyAchievementKeys)

export const studyCardSchema = z.object({
  /** The linguistic analysis; `null` when the collection has no language. */
  analysis: cardAnalysisSchema.nullable(),
  answer: studyAnswerRatingSchema.nullable(),
  back: z.string().min(flashcardTextRule.min).max(flashcardTextRule.max),
  notes: z.string().max(flashcardNotesRule.max).nullable(),
  flashcardId: z.string().min(1),
  front: z.string().min(flashcardTextRule.min).max(flashcardTextRule.max),
})

export const studySessionSchema = z.object({
  cards: z.array(studyCardSchema).min(1),
  collectionId: z.string().min(1),
  completedAt: z.string().datetime().nullable(),
  id: z.string().min(1),
  xpEarned: z.number().int().nonnegative(),
  startedAt: z.string().datetime(),
  status: studySessionStatusSchema,
})

export const studyProgressSchema = z.object({
  achievements: z.array(
    z.object({
      key: studyAchievementKeySchema,
      unlockedAt: z.string().datetime().nullable(),
    }),
  ),
  averageAccuracy: z.number().min(0).max(100).nullable(),
  cardsStudied: z.number().int().nonnegative(),
  completedSessions: z.number().int().nonnegative(),
  currentStreak: z.number().int().nonnegative(),
  dailyActivity: z
    .array(
      z.object({
        answers: z.number().int().nonnegative(),
        correct: z.number().int().nonnegative(),
        date: z.iso.date(),
      }),
    )
    .length(7),
  level: z.number().int().positive(),
  totalXp: z.number().int().nonnegative(),
  xpIntoLevel: z.number().int().nonnegative().max(249),
  xpToNextLevel: z.number().int().positive().max(250),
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
export const studyProgressResponseSchema = z.object({ progress: studyProgressSchema }).strict()

export const studyErrorCodes = {
  answerConflict: 'study_answer_conflict',
  invalidState: 'study_session_invalid_state',
  notFound: 'study_session_not_found',
  noCards: 'study_collection_has_no_cards',
  cardNotInSession: 'study_card_not_in_session',
} as const

export type StudyAnswerRating = z.infer<typeof studyAnswerRatingSchema>
export type StudyAchievementKey = z.infer<typeof studyAchievementKeySchema>
export type StudyProgress = z.infer<typeof studyProgressSchema>
export type StudySession = z.infer<typeof studySessionSchema>
export type StartStudySessionRequest = z.infer<typeof startStudySessionRequestSchema>
export type AnswerStudyCardRequest = z.infer<typeof answerStudyCardRequestSchema>
