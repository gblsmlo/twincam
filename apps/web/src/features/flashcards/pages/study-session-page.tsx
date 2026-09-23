import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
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
import { ArrowLeft, ArrowRight, Check, Volume2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { AppPageHeader } from '../../../components/app-page-header'
import { useStudyStatus } from '../../../libs/study-status'
import {
  StudyRequestError,
  abandonStudySessionRequest,
  answerStudyCardRequest,
  getStudySessionRequest,
} from '../http/study-sessions'
import { synthesizeSpeech } from '../http/synthesize-speech'

export const studySessionQueryKey = (sessionId: string) => ['study', 'sessions', sessionId] as const

export function StudySessionPage({ sessionId }: Readonly<{ sessionId: string }>) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const sessionQuery = useQuery({
    queryFn: () => getStudySessionRequest(sessionId),
    queryKey: studySessionQueryKey(sessionId),
  })
  const answerMutation = useMutation({
    mutationFn: ({ flashcardId, rating }: { flashcardId: string; rating: StudyAnswerRating }) =>
      answerStudyCardRequest(sessionId, { flashcardId, rating }),
    onSuccess: (session) => queryClient.setQueryData(studySessionQueryKey(sessionId), session),
  })
  const abandonMutation = useMutation({
    mutationFn: () => abandonStudySessionRequest(sessionId),
    onSuccess: async (session) => {
      queryClient.setQueryData(studySessionQueryKey(sessionId), session)
      await navigate({ to: '/flashcards', search: { collectionId: session.collectionId } })
    },
  })

  if (sessionQuery.isPending) {
    return (
      <p className='mx-auto w-full max-w-3xl p-8' role='status'>
        Carregando sessão…
      </p>
    )
  }
  if (sessionQuery.isError) {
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
        <Button onClick={() => navigate({ to: '/flashcards' })} variant='ghost'>
          Voltar aos flashcards
        </Button>
      </main>
    )
  }

  return (
    <ActiveStudySession
      answerError={answerMutation.error?.message}
      answering={answerMutation.isPending}
      onAbandon={() => abandonMutation.mutate()}
      onAnswer={(flashcardId, rating) => answerMutation.mutate({ flashcardId, rating })}
      onRetryAnswer={() => {
        if (answerMutation.variables) answerMutation.mutate(answerMutation.variables)
      }}
      session={sessionQuery.data}
      abandoning={abandonMutation.isPending}
      abandonError={abandonMutation.error?.message}
    />
  )
}

function ActiveStudySession({
  session,
  onAnswer,
  onAbandon,
  onRetryAnswer,
  answering,
  abandoning,
  answerError,
  abandonError,
}: Readonly<{
  session: StudySession
  onAnswer: (flashcardId: string, rating: StudyAnswerRating) => void
  onAbandon: () => void
  onRetryAnswer: () => void
  answering: boolean
  abandoning: boolean
  answerError?: string
  abandonError?: string
}>) {
  const navigate = useNavigate()
  const [revealed, setRevealed] = useState(false)
  const [speechError, setSpeechError] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const audioUrlRef = useRef<string | null>(null)
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null)
  const { setIsReviewing } = useStudyStatus()
  const currentCard = session.cards.find((card) => card.answer === null)
  const answeredCount = session.cards.filter((card) => card.answer !== null).length
  const correctCount = session.cards.filter((card) => card.answer === 'correct').length
  const reviewCount = session.cards.filter((card) => card.answer === 'review').length
  const progress = (answeredCount / session.cards.length) * 100

  useEffect(() => {
    setIsReviewing(session.status === 'active')
    return () => setIsReviewing(false)
  }, [session.status, setIsReviewing])

  useEffect(
    () => () => {
      audioRef.current?.pause()
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current)
      window.speechSynthesis?.cancel()
      if (utteranceRef.current) utteranceRef.current.onend = null
    },
    [],
  )

  async function speak() {
    if (!currentCard) return
    setSpeechError(false)
    setSpeaking(true)
    try {
      const { audioBase64, mimeType } = await synthesizeSpeech(currentCard.english)
      const binary = atob(audioBase64)
      const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0))
      const audioUrl = URL.createObjectURL(new Blob([bytes], { type: mimeType }))
      audioUrlRef.current = audioUrl
      const audio = new Audio(audioUrl)
      audioRef.current = audio
      const cleanupAudio = () => {
        URL.revokeObjectURL(audioUrl)
        audioUrlRef.current = null
        setSpeaking(false)
      }
      audio.onended = cleanupAudio
      audio.onerror = () => {
        cleanupAudio()
        setSpeechError(true)
      }
      await audio.play()
    } catch {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setSpeaking(false)
        setSpeechError(true)
        return
      }
      window.speechSynthesis.cancel()
      const utterance = new SpeechSynthesisUtterance(currentCard.english)
      utterance.lang = 'en-US'
      utterance.onend = () => setSpeaking(false)
      utterance.onerror = () => {
        setSpeaking(false)
        setSpeechError(true)
      }
      utteranceRef.current = utterance
      window.speechSynthesis.speak(utterance)
    }
  }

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
            </CardContent>
          </Card>
        )}
        <Button
          onClick={() =>
            navigate({ to: '/flashcards', search: { collectionId: session.collectionId } })
          }
        >
          Voltar aos flashcards
        </Button>
      </main>
    )
  }

  if (!currentCard) return null

  return (
    <main className='mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 overflow-y-auto p-4 sm:p-8'>
      <AppPageHeader
        actions={
          <Button disabled={abandoning} onClick={onAbandon} size='sm' variant='outline'>
            {abandoning ? 'Encerrando…' : 'Encerrar sessão'}
          </Button>
        }
        description='Lembre da tradução e ouça a pronúncia.'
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
      <Card className='overflow-hidden border-2 shadow-sm'>
        <CardHeader className='border-b bg-muted/30 px-5 py-4 sm:px-8'>
          <CardDescription>Como se diz em inglês?</CardDescription>
          <CardTitle className='text-2xl sm:text-3xl'>{currentCard.portuguese}</CardTitle>
        </CardHeader>
        <CardContent className='space-y-8 px-5 py-8 sm:px-8 sm:py-12'>
          <div aria-live='polite' className='min-h-28 space-y-3 text-center'>
            {revealed ? (
              <>
                <p className='font-semibold text-3xl tracking-tight sm:text-4xl'>
                  {currentCard.english}
                </p>
                {currentCard.example && (
                  <p className='text-muted-foreground'>{currentCard.example}</p>
                )}
              </>
            ) : (
              <p className='pt-4 text-muted-foreground'>A resposta aparece aqui.</p>
            )}
          </div>
          <div className='flex flex-col gap-3 sm:flex-row sm:justify-center'>
            <Button
              aria-label={`Ouvir ${currentCard.english}`}
              loading={speaking}
              onClick={speak}
              variant='outline'
            >
              <Volume2 /> Ouvir pronúncia
            </Button>
            {!revealed ? (
              <Button onClick={() => setRevealed(true)}>
                Revelar inglês <ArrowRight />
              </Button>
            ) : (
              <span className='text-muted-foreground self-center text-sm'>
                Escolha sua resposta abaixo
              </span>
            )}
          </div>
          {speechError && (
            <p className='text-center text-destructive text-sm' role='status'>
              Não foi possível reproduzir a pronúncia. Tente ouvir novamente.
            </p>
          )}
          {answerError && (
            <div className='space-y-2 text-center'>
              <p className='text-destructive text-sm' role='alert'>
                {answerError}
              </p>
              <Button onClick={onRetryAnswer} size='sm' variant='outline'>
                Tentar responder novamente
              </Button>
            </div>
          )}
          {abandonError && (
            <p className='text-destructive text-center text-sm' role='alert'>
              {abandonError}
            </p>
          )}
        </CardContent>
      </Card>
      <div className='grid grid-cols-2 gap-3'>
        <Button
          disabled={!revealed || answering}
          onClick={() => onAnswer(currentCard.flashcardId, 'review')}
          size='lg'
          variant='outline'
        >
          <X /> Preciso revisar
        </Button>
        <Button
          disabled={!revealed || answering}
          onClick={() => onAnswer(currentCard.flashcardId, 'correct')}
          size='lg'
          variant='secondary'
        >
          <Check /> Acertei
        </Button>
      </div>
      <Button className='self-start' onClick={onAbandon} size='sm' variant='ghost'>
        <ArrowLeft /> Voltar aos flashcards
      </Button>
    </main>
  )
}
