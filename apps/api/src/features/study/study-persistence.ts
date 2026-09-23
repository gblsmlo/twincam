import { conflictError, notFoundError, validationError } from '@twincam/core/errors'
import { err, ok } from '@twincam/core/result'
import type {
  AnswerStudyCardInput,
  StartStudySessionInput,
  StudyAnswerRating,
  StudyRepository,
  StudySession,
} from '@twincam/core/study'
import { studyErrorCodes } from '@twincam/core/study'
import type { WorkspaceTx } from '@twincam/infra-database/client'
import {
  collections,
  flashcards,
  studyAnswers,
  studySessions,
} from '@twincam/infra-database/schema'
import { and, asc, eq, inArray, ne } from 'drizzle-orm'

const SESSION_CARD_LIMIT = 20

type StudyOperations = Pick<
  StudyRepository,
  'startSession' | 'getSession' | 'answerCard' | 'abandonSession'
>

const sessionSelect = {
  cardIds: studySessions.cardIds,
  collectionId: studySessions.collectionId,
  completedAt: studySessions.completedAt,
  id: studySessions.id,
  startedAt: studySessions.startedAt,
  status: studySessions.status,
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
    const [cards, answers] = cardIds.length
      ? await Promise.all([
          tx
            .select({
              english: flashcards.english,
              example: flashcards.example,
              id: flashcards.id,
              portuguese: flashcards.portuguese,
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
        ])
      : [[], []]
    const cardsById = new Map(cards.map((card) => [card.id, card]))
    const answersByCardId = new Map(answers.map((answer) => [answer.flashcardId, answer.rating]))
    const orderedCards = cardIds.flatMap((id) => {
      const card = cardsById.get(id)
      return card
        ? [
            {
              answer: (answersByCardId.get(id) as StudyAnswerRating | undefined) ?? null,
              english: card.english,
              example: card.example,
              flashcardId: id,
              portuguese: card.portuguese,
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
          ),
        )
        .limit(1)
      if (!collection) return notFound()

      const selectedCard = input.startingFlashcardId
        ? await tx
            .select({
              english: flashcards.english,
              example: flashcards.example,
              id: flashcards.id,
              portuguese: flashcards.portuguese,
            })
            .from(flashcards)
            .where(
              and(
                eq(flashcards.organizationId, organizationId),
                eq(flashcards.collectionId, input.collectionId),
                eq(flashcards.id, input.startingFlashcardId),
              ),
            )
            .limit(1)
        : []
      if (input.startingFlashcardId && !selectedCard[0]) return notFound()

      const cards = await tx
        .select({
          english: flashcards.english,
          example: flashcards.example,
          id: flashcards.id,
          portuguese: flashcards.portuguese,
        })
        .from(flashcards)
        .where(
          and(
            eq(flashcards.organizationId, organizationId),
            eq(flashcards.collectionId, input.collectionId),
            ...(input.startingFlashcardId ? [ne(flashcards.id, input.startingFlashcardId)] : []),
          ),
        )
        .orderBy(asc(flashcards.createdAt), asc(flashcards.id))
        .limit(input.startingFlashcardId ? SESSION_CARD_LIMIT - 1 : SESSION_CARD_LIMIT)

      if (!cards.length && !selectedCard.length) {
        return err(
          validationError(studyErrorCodes.noCards, 'Adicione cartões ao deck antes de estudar.'),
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
        .select({ id: studyAnswers.id })
        .from(studyAnswers)
        .where(
          and(
            eq(studyAnswers.organizationId, organizationId),
            eq(studyAnswers.sessionId, input.sessionId),
          ),
        )
      if (answered.length >= session.cardIds.length) {
        await tx
          .update(studySessions)
          .set({ completedAt: new Date(), status: 'completed' })
          .where(
            and(
              eq(studySessions.organizationId, organizationId),
              eq(studySessions.id, input.sessionId),
            ),
          )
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
  }
}
