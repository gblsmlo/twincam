import { conflictError, notFoundError, validationError } from '@twincam/core/errors'
import { err, ok } from '@twincam/core/result'
import type {
  AnswerStudyCardInput,
  StartStudySessionInput,
  StudyAchievementKey,
  StudyAnswerRating,
  StudyProgress,
  StudyRepository,
  StudySession,
} from '@twincam/core/study'
import { studyErrorCodes } from '@twincam/core/study'
import type { WorkspaceTx } from '@twincam/infra-database/client'
import {
  collections,
  flashcards,
  studyAchievements,
  studyAnswers,
  studySessions,
} from '@twincam/infra-database/schema'
import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, ne, sql } from 'drizzle-orm'

import { createAnalysisOperations } from '../language-analysis/analysis-persistence'

const SESSION_CARD_LIMIT = 20

type StudyOperations = Pick<
  StudyRepository,
  'startSession' | 'getSession' | 'answerCard' | 'abandonSession' | 'getProgress'
>

const sessionSelect = {
  cardIds: studySessions.cardIds,
  collectionId: studySessions.collectionId,
  completedAt: studySessions.completedAt,
  id: studySessions.id,
  startedAt: studySessions.startedAt,
  status: studySessions.status,
  xpEarned: studySessions.xpEarned,
}

const achievementKeys: StudyAchievementKey[] = ['first_session', 'streak_5', 'accuracy_90']

const utcDate = (date: Date) => date.toISOString().slice(0, 10)

const shiftUtcDate = (date: string, amount: number) => {
  const shifted = new Date(`${date}T00:00:00.000Z`)
  shifted.setUTCDate(shifted.getUTCDate() + amount)
  return utcDate(shifted)
}

const calculateStreak = (dates: string[], today: string) => {
  const latest = dates[0]
  if (latest !== today && latest !== shiftUtcDate(today, -1)) return 0
  let expected = latest
  let streak = 0
  for (const date of dates) {
    if (date !== expected) break
    streak += 1
    expected = shiftUtcDate(expected, -1)
  }
  return streak
}

export const createStudyOperations = (tx: WorkspaceTx, organizationId: string): StudyOperations => {
  const loadSession = async (sessionId: string, userId: string): Promise<StudySession | null> => {
    const [row] = await tx
      .select(sessionSelect)
      .from(studySessions)
      .where(
        and(
          eq(studySessions.organizationId, organizationId),
          eq(studySessions.id, sessionId),
          eq(studySessions.userId, userId),
        ),
      )
      .limit(1)
    if (!row) return null

    const cardIds = row.cardIds
    const [cards, answers, analyses] = cardIds.length
      ? await Promise.all([
          tx
            .select({
              back: flashcards.back,
              notes: flashcards.notes,
              id: flashcards.id,
              front: flashcards.front,
            })
            .from(flashcards)
            .where(
              and(
                eq(flashcards.organizationId, organizationId),
                eq(flashcards.collectionId, row.collectionId),
                inArray(flashcards.id, cardIds),
              ),
            ),
          tx
            .select({ flashcardId: studyAnswers.flashcardId, rating: studyAnswers.rating })
            .from(studyAnswers)
            .where(
              and(
                eq(studyAnswers.organizationId, organizationId),
                eq(studyAnswers.sessionId, row.id),
              ),
            ),
          createAnalysisOperations(tx, organizationId).loadCardAnalyses(cardIds),
        ])
      : [[], [], new Map()]
    const cardsById = new Map(cards.map((card) => [card.id, card]))
    const answersByCardId = new Map(answers.map((answer) => [answer.flashcardId, answer.rating]))
    const orderedCards = cardIds.flatMap((id) => {
      const card = cardsById.get(id)
      return card
        ? [
            {
              answer: (answersByCardId.get(id) as StudyAnswerRating | undefined) ?? null,
              analysis: analyses.get(id) ?? null,
              back: card.back,
              notes: card.notes,
              flashcardId: id,
              front: card.front,
            },
          ]
        : []
    })
    if (!orderedCards.length) return null
    return {
      cards: orderedCards,
      collectionId: row.collectionId,
      completedAt: row.completedAt?.toISOString() ?? null,
      id: row.id,
      startedAt: row.startedAt.toISOString(),
      status: row.status as StudySession['status'],
      xpEarned: row.xpEarned,
    }
  }

  const unlockAchievement = async (userId: string, key: StudyAchievementKey, unlockedAt: Date) => {
    await tx
      .insert(studyAchievements)
      .values({
        id: crypto.randomUUID(),
        key,
        organizationId,
        unlockedAt,
        userId,
      })
      .onConflictDoNothing({
        target: [studyAchievements.organizationId, studyAchievements.userId, studyAchievements.key],
      })
  }

  const getProgress = async (userId: string): Promise<StudyProgress> => {
    const [summary, answerTotals] = await Promise.all([
      tx
        .select({
          completedSessions: sql<number>`count(*)::int`,
          totalXp: sql<number>`coalesce(sum(${studySessions.xpEarned}), 0)::int`,
        })
        .from(studySessions)
        .where(
          and(
            eq(studySessions.organizationId, organizationId),
            eq(studySessions.userId, userId),
            eq(studySessions.status, 'completed'),
          ),
        ),
      tx
        .select({
          cardsStudied: sql<number>`count(*)::int`,
          correctAnswers: sql<number>`count(*) filter (where ${studyAnswers.rating} = 'correct')::int`,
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
          and(eq(studySessions.organizationId, organizationId), eq(studySessions.userId, userId)),
        ),
    ])
    const today = utcDate(new Date())
    const weekStart = shiftUtcDate(today, -6)
    const dailyDate = sql<string>`to_char(${studyAnswers.answeredAt} at time zone 'UTC', 'YYYY-MM-DD')`
    const [dailyRows, completedDayRows, unlockedRows] = await Promise.all([
      tx
        .select({
          answers: sql<number>`count(*)::int`,
          correct: sql<number>`count(*) filter (where ${studyAnswers.rating} = 'correct')::int`,
          date: dailyDate,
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
            eq(studySessions.organizationId, organizationId),
            eq(studySessions.userId, userId),
            gte(studyAnswers.answeredAt, new Date(`${weekStart}T00:00:00.000Z`)),
          ),
        )
        .groupBy(dailyDate),
      tx
        .selectDistinct({
          date: sql<string>`to_char(${studySessions.completedAt} at time zone 'UTC', 'YYYY-MM-DD')`,
        })
        .from(studySessions)
        .where(
          and(
            eq(studySessions.organizationId, organizationId),
            eq(studySessions.userId, userId),
            eq(studySessions.status, 'completed'),
            isNotNull(studySessions.completedAt),
          ),
        )
        .orderBy(desc(sql`to_char(${studySessions.completedAt} at time zone 'UTC', 'YYYY-MM-DD')`)),
      tx
        .select({ key: studyAchievements.key, unlockedAt: studyAchievements.unlockedAt })
        .from(studyAchievements)
        .where(
          and(
            eq(studyAchievements.organizationId, organizationId),
            eq(studyAchievements.userId, userId),
          ),
        ),
    ])
    const [totals] = summary
    const [answers] = answerTotals
    const dailyByDate = new Map(dailyRows.map((row) => [row.date, row]))
    const completedDates = completedDayRows.map((row) => row.date)
    const achievedByKey = new Map(
      unlockedRows.map((row) => [row.key, row.unlockedAt.toISOString()]),
    )
    const totalXp = totals?.totalXp ?? 0
    const xpIntoLevel = totalXp % 250

    return {
      achievements: achievementKeys.map((key) => ({
        key,
        unlockedAt: achievedByKey.get(key) ?? null,
      })),
      averageAccuracy: answers?.cardsStudied
        ? Math.round(((answers.correctAnswers ?? 0) / answers.cardsStudied) * 100)
        : null,
      cardsStudied: answers?.cardsStudied ?? 0,
      completedSessions: totals?.completedSessions ?? 0,
      currentStreak: calculateStreak(completedDates, today),
      dailyActivity: Array.from({ length: 7 }, (_, index) => {
        const date = shiftUtcDate(weekStart, index)
        const activity = dailyByDate.get(date)
        return { answers: activity?.answers ?? 0, correct: activity?.correct ?? 0, date }
      }),
      level: Math.floor(totalXp / 250) + 1,
      totalXp,
      xpIntoLevel,
      xpToNextLevel: 250 - xpIntoLevel,
    }
  }

  const notFound = () =>
    err(notFoundError(studyErrorCodes.notFound, 'A sessão de estudo não foi encontrada.'))

  return {
    startSession: async (input: StartStudySessionInput) => {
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
        .limit(1)
      if (!collection) return notFound()

      const selectedCard = input.startingFlashcardId
        ? await tx
            .select({
              back: flashcards.back,
              notes: flashcards.notes,
              id: flashcards.id,
              front: flashcards.front,
            })
            .from(flashcards)
            .where(
              and(
                eq(flashcards.organizationId, organizationId),
                eq(flashcards.collectionId, input.collectionId),
                eq(flashcards.id, input.startingFlashcardId),
                isNull(flashcards.archivedAt),
              ),
            )
            .limit(1)
        : []
      if (input.startingFlashcardId && !selectedCard[0]) return notFound()

      const cards = await tx
        .select({
          back: flashcards.back,
          notes: flashcards.notes,
          id: flashcards.id,
          front: flashcards.front,
        })
        .from(flashcards)
        .where(
          and(
            eq(flashcards.organizationId, organizationId),
            eq(flashcards.collectionId, input.collectionId),
            isNull(flashcards.archivedAt),
            ...(input.startingFlashcardId ? [ne(flashcards.id, input.startingFlashcardId)] : []),
          ),
        )
        .orderBy(asc(flashcards.createdAt), asc(flashcards.id))
        .limit(input.startingFlashcardId ? SESSION_CARD_LIMIT - 1 : SESSION_CARD_LIMIT)

      if (!cards.length && !selectedCard.length) {
        return err(
          validationError(studyErrorCodes.noCards, 'Adicione cartões à coleção antes de estudar.'),
        )
      }
      const orderedCards = selectedCard.length ? [...selectedCard, ...cards] : cards
      await tx.insert(studySessions).values({
        cardIds: orderedCards.map(({ id }) => id),
        collectionId: input.collectionId,
        id: input.sessionId,
        organizationId,
        userId: input.userId,
      })
      const session = await loadSession(input.sessionId, input.userId)
      return session ? ok(session) : notFound()
    },

    getSession: async ({ sessionId, userId }) => {
      const session = await loadSession(sessionId, userId)
      return session ? ok(session) : notFound()
    },

    answerCard: async (input: AnswerStudyCardInput) => {
      const [session] = await tx
        .select({
          cardIds: studySessions.cardIds,
          collectionId: studySessions.collectionId,
          status: studySessions.status,
          userId: studySessions.userId,
        })
        .from(studySessions)
        .where(
          and(
            eq(studySessions.organizationId, organizationId),
            eq(studySessions.id, input.sessionId),
            eq(studySessions.userId, input.userId),
          ),
        )
        .for('update')
        .limit(1)
      if (!session) return notFound()
      if (!session.cardIds.includes(input.flashcardId)) {
        return err(
          notFoundError(studyErrorCodes.cardNotInSession, 'O cartão não pertence a esta sessão.'),
        )
      }
      const [existing] = await tx
        .select({ rating: studyAnswers.rating })
        .from(studyAnswers)
        .where(
          and(
            eq(studyAnswers.organizationId, organizationId),
            eq(studyAnswers.sessionId, input.sessionId),
            eq(studyAnswers.flashcardId, input.flashcardId),
          ),
        )
        .limit(1)
      if (existing) {
        if (existing.rating !== input.rating) {
          return err(
            conflictError(
              studyErrorCodes.answerConflict,
              'Este cartão já recebeu uma resposta nesta sessão.',
            ),
          )
        }
        const current = await loadSession(input.sessionId, input.userId)
        return current ? ok(current) : notFound()
      }
      if (session.status !== 'active') {
        return err(
          conflictError(studyErrorCodes.invalidState, 'Esta sessão não aceita novas respostas.'),
        )
      }

      await tx.insert(studyAnswers).values({
        collectionId: session.collectionId,
        flashcardId: input.flashcardId,
        id: crypto.randomUUID(),
        organizationId,
        rating: input.rating,
        sessionId: input.sessionId,
      })
      const answered = await tx
        .select({ id: studyAnswers.id, rating: studyAnswers.rating })
        .from(studyAnswers)
        .where(
          and(
            eq(studyAnswers.organizationId, organizationId),
            eq(studyAnswers.sessionId, input.sessionId),
          ),
        )
      if (answered.length >= session.cardIds.length) {
        const completedAt = new Date()
        const xpEarned = answered.filter((answer) => answer.rating === 'correct').length * 10
        await tx
          .update(studySessions)
          .set({ completedAt, status: 'completed', xpEarned })
          .where(
            and(
              eq(studySessions.organizationId, organizationId),
              eq(studySessions.id, input.sessionId),
            ),
          )
        await unlockAchievement(session.userId, 'first_session', completedAt)
        const correctCount = answered.filter((answer) => answer.rating === 'correct').length
        if (session.cardIds.length >= 10 && correctCount / session.cardIds.length >= 0.9) {
          await unlockAchievement(session.userId, 'accuracy_90', completedAt)
        }
        const completedSessions = await tx
          .select({ completedAt: studySessions.completedAt })
          .from(studySessions)
          .where(
            and(
              eq(studySessions.organizationId, organizationId),
              eq(studySessions.userId, session.userId),
              eq(studySessions.status, 'completed'),
              isNotNull(studySessions.completedAt),
            ),
          )
        const completionDates = [
          ...new Set(
            completedSessions
              .flatMap(({ completedAt: date }) => (date ? [utcDate(date)] : []))
              .sort()
              .reverse(),
          ),
        ]
        if (calculateStreak(completionDates, utcDate(completedAt)) >= 5) {
          await unlockAchievement(session.userId, 'streak_5', completedAt)
        }
      }
      const updated = await loadSession(input.sessionId, input.userId)
      return updated ? ok(updated) : notFound()
    },

    abandonSession: async ({ sessionId, userId }) => {
      const [session] = await tx
        .select({ status: studySessions.status })
        .from(studySessions)
        .where(
          and(
            eq(studySessions.organizationId, organizationId),
            eq(studySessions.id, sessionId),
            eq(studySessions.userId, userId),
          ),
        )
        .for('update')
        .limit(1)
      if (!session) return notFound()
      if (session.status === 'active') {
        await tx
          .update(studySessions)
          .set({ status: 'abandoned' })
          .where(
            and(eq(studySessions.organizationId, organizationId), eq(studySessions.id, sessionId)),
          )
      }
      const updated = await loadSession(sessionId, userId)
      return updated ? ok(updated) : notFound()
    },

    getProgress: async ({ userId }) => ok(await getProgress(userId)),
  }
}
