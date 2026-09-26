import { collectionListsQueryKey, collectionsQueryOptions } from '@features/collections'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import type { StudyAnswerRating, StudySession } from '@twincam/core/study'
import { Badge } from '@twincam/ui/components/badge'
import { Button } from '@twincam/ui/components/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@twincam/ui/components/card'
import { Progress, ProgressIndicator, ProgressTrack } from '@twincam/ui/components/progress'
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { AppPageHeader } from '../../../components/app-page-header'
import { useStudyStatus } from '../../../libs/study-status'
import { FlashcardItem } from '../components/flashcard-item'
import { LanguageAnalysis } from '../components/language-analysis'
import { useEnglishSpeech } from '../hooks/use-english-speech'
import { retryAnalysisRequest } from '../http/retry-analysis'
import {
  StudyRequestError,
  abandonStudySessionRequest,
  answerStudyCardRequest,
  getStudySessionRequest,
} from '../http/study-sessions'

export const studySessionQueryKey = (sessionId: string) => ['study', 'sessions', sessionId] as const

export function StudySessionPage({ sessionId }: Readonly<{ sessionId: string }>) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const sessionQuery = useQuery({
    queryFn: () => getStudySessionRequest(sessionId),
    queryKey: studySessionQueryKey(sessionId),
    // The worker writes the analysis in the background; poll only while one is on its way.
    refetchInterval: (query) =>
      query.state.data?.status === 'active' &&
      query.state.data.cards.some((card) => card.analysis?.status === 'pending')
        ? 3_000
        : false,
  })
  const retryAnalysisMutation = useMutation({
    mutationFn: (flashcardId: string) =>
      retryAnalysisRequest({
        collectionId: sessionQuery.data?.collectionId ?? '',
        flashcardId,
      }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: studySessionQueryKey(sessionId) }),
  })
  const answerMutation = useMutation({
    mutationFn: ({ flashcardId, rating }: { flashcardId: string; rating: StudyAnswerRating }) =>
      answerStudyCardRequest(sessionId, { flashcardId, rating }),
    onSuccess: async (session) => {
      queryClient.setQueryData(studySessionQueryKey(sessionId), session)
      // Every answer moves the collection's accuracy and last-studied date.
      void queryClient.invalidateQueries({ queryKey: collectionListsQueryKey })
      if (session.status === 'completed') {
        await queryClient.invalidateQueries({ queryKey: ['study', 'progress'] })
      }
    },
  })
  const abandonMutation = useMutation({
    mutationFn: () => abandonStudySessionRequest(sessionId),
    onSuccess: async (session) => {
      queryClient.setQueryData(studySessionQueryKey(sessionId), session)
      await navigate({ to: '/flashcards', search: { collectionId: session.collectionId } })
    },
  })
  const activeFlashcardId = sessionQuery.data?.cards.find(
    (card) => card.answer === null,
  )?.flashcardId
  const answerConflict =
    answerMutation.error instanceof StudyRequestError &&
    answerMutation.error.code === 'study_answer_conflict' &&
    answerMutation.variables?.flashcardId === activeFlashcardId

  if (sessionQuery.isPending) {
    return (
      <p className='mx-auto w-full max-w-3xl p-8' role='status'>
        Carregando sessão…
      </p>
    )
  }
  if (sessionQuery.isError && !sessionQuery.data) {
    return (
      <main className='mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 p-4 sm:p-8'>
        <p className='text-destructive' role='alert'>
          {sessionQuery.error instanceof StudyRequestError && sessionQuery.error.status === 404
            ? 'Esta sessão não está mais disponível.'
            : 'Não foi possível carregar a sessão. Tente novamente.'}
        </p>
        <Button onClick={() => void sessionQuery.refetch()} variant='outline'>
          Tentar novamente
        </Button>
        <Button onClick={() => navigate({ to: '/collections' })} variant='ghost'>
          Voltar às coleções
        </Button>
      </main>
    )
  }

  return (
    <ActiveStudySession
      answerConflict={answerConflict}
      answerError={
        answerMutation.variables?.flashcardId === activeFlashcardId
          ? answerMutation.error?.message
          : undefined
      }
      answering={answerMutation.isPending}
      onAbandon={() => abandonMutation.mutate()}
      onAnswer={(flashcardId, rating) => answerMutation.mutate({ flashcardId, rating })}
      onRetryAnswer={() => {
        if (answerConflict) {
          void queryClient.invalidateQueries({ queryKey: studySessionQueryKey(sessionId) })
        } else if (answerMutation.variables) {
          answerMutation.mutate(answerMutation.variables)
        }
      }}
      onCardChanged={answerMutation.reset}
      onRefresh={() => void sessionQuery.refetch()}
      onRetryAnalysis={(flashcardId) => retryAnalysisMutation.mutate(flashcardId)}
      retryingAnalysis={retryAnalysisMutation.isPending}
      sessionLoadError={
        sessionQuery.isError && sessionQuery.data
          ? 'Não foi possível atualizar a sessão. Exibindo as respostas disponíveis.'
          : undefined
      }
      onRetrySession={() => void sessionQuery.refetch()}
      session={sessionQuery.data}
      abandoning={abandonMutation.isPending}
      abandonError={abandonMutation.error?.message}
    />
  )
}

function ActiveStudySession({
  session,
  answerConflict,
  onAnswer,
  onAbandon,
  onRetryAnswer,
  answering,
  abandoning,
  answerError,
  abandonError,
  onCardChanged,
  onRefresh,
  onRetryAnalysis,
  retryingAnalysis,
  sessionLoadError,
  onRetrySession,
}: Readonly<{
  session: StudySession
  answerConflict: boolean
  onAnswer: (flashcardId: string, rating: StudyAnswerRating) => void
  onAbandon: () => void
  onRetryAnswer: () => void
  answering: boolean
  abandoning: boolean
  answerError?: string
  abandonError?: string
  onCardChanged: () => void
  onRefresh: () => void
  onRetryAnalysis: (flashcardId: string) => void
  retryingAnalysis: boolean
  sessionLoadError?: string
  onRetrySession: () => void
}>) {
  const navigate = useNavigate()
  const [revealed, setRevealed] = useState(false)
  const questionRef = useRef<HTMLElement | null>(null)
  const previousCardIdRef = useRef<string | undefined>(undefined)
  const onCardChangedRef = useRef(onCardChanged)
  const { setIsReviewing } = useStudyStatus()
  const speak = useEnglishSpeech()
  const collectionsQuery = useInfiniteQuery(collectionsQueryOptions())
  const collectionName = collectionsQuery.data?.pages
    .flatMap((page) => page.items)
    .find((collection) => collection.id === session.collectionId)?.name
  const currentCard = session.cards.find((card) => card.answer === null)
  const answeredCount = session.cards.filter((card) => card.answer !== null).length
  const correctCount = session.cards.filter((card) => card.answer === 'correct').length
  const reviewCount = session.cards.filter((card) => card.answer === 'review').length
  const progress = (answeredCount / session.cards.length) * 100

  useEffect(() => {
    setIsReviewing(session.status === 'active')
    return () => setIsReviewing(false)
  }, [session.status, setIsReviewing])

  useEffect(() => {
    onCardChangedRef.current = onCardChanged
  }, [onCardChanged])

  useEffect(() => {
    const previousCardId = previousCardIdRef.current
    if (previousCardId === currentCard?.flashcardId) return
    previousCardIdRef.current = currentCard?.flashcardId
    if (previousCardId === undefined) return
    if (currentCard) questionRef.current?.focus()
    onCardChangedRef.current()
    setRevealed(false)
  }, [currentCard?.flashcardId])

  if (session.status !== 'active') {
    return (
      <main className='mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 sm:p-8'>
        <AppPageHeader
          description={session.status === 'completed' ? 'Sessão concluída.' : 'Sessão encerrada.'}
          title={session.status === 'completed' ? 'Revisão finalizada' : 'Sessão abandonada'}
        />
        {session.status === 'completed' && (
          <Card>
            <CardHeader>
              <CardTitle>Resumo da sessão</CardTitle>
              <CardDescription>
                {answeredCount} de {session.cards.length} cartões respondidos
              </CardDescription>
            </CardHeader>
            <CardContent className='flex gap-3'>
              <Badge variant='secondary'>{correctCount} acertos</Badge>
              <Badge variant='outline'>{reviewCount} para revisar</Badge>
              <Badge>{session.xpEarned} XP ganhos</Badge>
            </CardContent>
          </Card>
        )}
        <Button
          onClick={() =>
            navigate({ to: '/flashcards', search: { collectionId: session.collectionId } })
          }
        >
          Voltar à coleção
        </Button>
      </main>
    )
  }

  if (!currentCard) {
    return (
      <main className='mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 p-4 sm:p-8'>
        <p className='text-destructive' role='alert'>
          Não há cartões pendentes nesta sessão. Atualize o estado ou volte à coleção.
        </p>
        <Button onClick={onRefresh} variant='outline'>
          Atualizar sessão
        </Button>
        <Button
          onClick={() =>
            navigate({ to: '/flashcards', search: { collectionId: session.collectionId } })
          }
          variant='ghost'
        >
          Voltar à coleção
        </Button>
      </main>
    )
  }

  return (
    <main className='mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 overflow-y-auto p-4 sm:p-8'>
      {sessionLoadError && (
        <div className='flex flex-wrap items-center gap-2'>
          <p className='text-destructive text-sm' role='alert'>
            {sessionLoadError}
          </p>
          <Button disabled={answering || abandoning} onClick={onRetrySession} variant='outline'>
            Atualizar sessão
          </Button>
        </div>
      )}
      <AppPageHeader
        actions={
          <Button disabled={abandoning} onClick={onAbandon} variant='outline'>
            {abandoning ? 'Encerrando…' : 'Encerrar sessão'}
          </Button>
        }
        description='Tente responder antes de revelar o verso do cartão.'
        title='Sessão de estudo'
      />
      <Progress aria-label='Progresso da revisão' value={progress}>
        <ProgressTrack>
          <ProgressIndicator />
        </ProgressTrack>
      </Progress>
      <p className='text-muted-foreground text-sm' role='status'>
        Cartão {answeredCount + 1} de {session.cards.length}
      </p>
      <FlashcardItem
        appearance='flat'
        card={currentCard}
        collectionName={collectionName}
        face={revealed ? 'both' : 'front'}
        headingLevel={2}
        ref={questionRef}
      >
        {currentCard.analysis && (
          <LanguageAnalysis
            analysis={currentCard.analysis}
            englishText={
              currentCard.analysis.status === 'ready' && currentCard.analysis.englishSide
                ? currentCard[currentCard.analysis.englishSide]
                : null
            }
            key={currentCard.flashcardId}
            onListen={(text) => void speak(text)}
            onRetry={() => onRetryAnalysis(currentCard.flashcardId)}
            retrying={retryingAnalysis}
          />
        )}
      </FlashcardItem>
      {/* The card shows the answer, but a screen reader only hears it through this region. */}
      <p aria-live='polite' className='sr-only'>
        {revealed ? `Resposta: ${currentCard.back}` : ''}
      </p>
      <div className='flex flex-col items-center gap-3'>
        {revealed ? (
          <span className='text-muted-foreground text-sm'>Escolha sua resposta abaixo</span>
        ) : (
          <Button onClick={() => setRevealed(true)}>
            Revelar resposta <ArrowRight />
          </Button>
        )}
        {answerError && (
          <>
            <p className='text-destructive text-sm' role='alert'>
              {answerError}
            </p>
            <Button onClick={onRetryAnswer} variant='outline'>
              {answerConflict ? 'Atualizar sessão' : 'Tentar responder novamente'}
            </Button>
          </>
        )}
        {abandonError && (
          <p className='text-destructive text-sm' role='alert'>
            {abandonError}
          </p>
        )}
      </div>
      <div className='grid gap-3 sm:grid-cols-2'>
        <Button
          disabled={!revealed || answering || Boolean(answerError) || abandoning}
          onClick={() => onAnswer(currentCard.flashcardId, 'review')}
          size='lg'
          variant='outline'
        >
          <X /> Preciso revisar
        </Button>
        <Button
          disabled={!revealed || answering || Boolean(answerError) || abandoning}
          onClick={() => onAnswer(currentCard.flashcardId, 'correct')}
          size='lg'
          variant='secondary'
        >
          <Check /> Acertei
        </Button>
      </div>
      <Button className='self-start' disabled={abandoning} onClick={onAbandon} variant='ghost'>
        <ArrowLeft /> Voltar à coleção
      </Button>
    </main>
  )
}
