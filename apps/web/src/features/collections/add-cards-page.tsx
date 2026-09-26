import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { Button } from '@twincam/ui/components/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@twincam/ui/components/card'
import { Input } from '@twincam/ui/components/input'
import { Label } from '@twincam/ui/components/label'
import { Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { AppPageLayout } from '../../layouts/app-page-layout'
import { createFlashcard } from './http/create-flashcard'
import { collectionListsQueryKey, collectionsQueryKey } from './query-options'

type CardDraft = {
  back: string
  id: number
  front: string
}

const emptyCard = (id: number): CardDraft => ({ back: '', id, front: '' })

export function AddCardsPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { collectionId } = useSearch({ from: '/(authenticated)/new-collection-cards' })
  const [cards, setCards] = useState<CardDraft[]>([emptyCard(1)])
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string>()
  const [draftWarning, setDraftWarning] = useState<string>()
  const [draftsLoaded, setDraftsLoaded] = useState(false)
  const draftKey = `new-deck-phrases:${collectionId ?? ''}`

  useEffect(() => {
    if (!collectionId) return
    try {
      const saved = sessionStorage.getItem(draftKey)
      if (saved) {
        const parsed: unknown = JSON.parse(saved)
        if (
          Array.isArray(parsed) &&
          parsed.every(
            (item) =>
              typeof item.id === 'number' &&
              (typeof item.front === 'string' || typeof item.portuguese === 'string') &&
              (typeof item.back === 'string' || typeof item.english === 'string'),
          )
        ) {
          setCards(
            parsed.map((item) => {
              const draft = item as Record<string, unknown>
              return {
                back: typeof draft.back === 'string' ? draft.back : String(draft.english),
                front: typeof draft.front === 'string' ? draft.front : String(draft.portuguese),
                id: Number(draft.id),
              }
            }),
          )
        }
      }
    } catch {
      try {
        sessionStorage.removeItem(draftKey)
      } catch {
        setDraftWarning('O rascunho salvo neste navegador não pôde ser recuperado.')
      }
    }
    setDraftsLoaded(true)
  }, [collectionId, draftKey])

  useEffect(() => {
    if (!draftsLoaded || !collectionId) return
    try {
      sessionStorage.setItem(draftKey, JSON.stringify(cards))
      setDraftWarning(undefined)
    } catch {
      setDraftWarning('O navegador não conseguiu salvar o rascunho automaticamente.')
    }
  }, [collectionId, draftKey, draftsLoaded, cards])

  function updateCard(id: number, field: 'back' | 'front', value: string) {
    setError(undefined)
    setCards((current) =>
      current.map((card) => (card.id === id ? { ...card, [field]: value } : card)),
    )
  }

  function addCard() {
    setError(undefined)
    setCards((current) => [...current, emptyCard(Math.max(0, ...current.map(({ id }) => id)) + 1)])
  }

  async function saveCards() {
    if (!collectionId) {
      setError('Não foi possível identificar a coleção. Volte à biblioteca e tente novamente.')
      return
    }
    const drafts = cards.filter((card) => card.front.trim() || card.back.trim())
    const incomplete = drafts.some((card) => !card.front.trim() || !card.back.trim())
    if (incomplete) {
      setError('Preencha a frente e o verso de cada cartão ou remova o cartão incompleto.')
      return
    }
    if (drafts.length === 0) {
      try {
        sessionStorage.removeItem(draftKey)
      } catch {
        setDraftWarning('Não foi possível limpar o rascunho salvo neste navegador.')
      }
      void navigate({ to: '/flashcards', search: { collectionId } })
      return
    }

    setIsSaving(true)
    setError(undefined)
    const results = await Promise.allSettled(
      drafts.map((card) =>
        createFlashcard(collectionId, {
          back: card.back.trim(),
          front: card.front.trim(),
        }),
      ),
    )
    const savedIds = new Set(
      results.flatMap((result, index) =>
        result.status === 'fulfilled' ? [drafts[index]?.id] : [],
      ),
    )
    setCards((current) => {
      const remaining = current.filter((card) => !savedIds.has(card.id))
      return remaining.length > 0
        ? remaining
        : [emptyCard(Math.max(0, ...current.map(({ id }) => id)) + 1)]
    })
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: [...collectionsQueryKey, collectionId, 'flashcards'],
      }),
      queryClient.invalidateQueries({ queryKey: collectionListsQueryKey }),
    ])
    setIsSaving(false)

    if (results.some((result) => result.status === 'rejected')) {
      setError(
        'Alguns cartões não foram salvos. Os que falharam continuam aqui para tentar de novo.',
      )
      return
    }
    try {
      sessionStorage.removeItem(draftKey)
    } catch {
      setDraftWarning('Os cartões foram salvos, mas não foi possível limpar o rascunho local.')
    }
    void navigate({ to: '/flashcards', search: { collectionId } })
  }

  return (
    <AppPageLayout
      actions={
        collectionId ? (
          <Button disabled={isSaving} onClick={saveCards}>
            {isSaving ? 'Salvando…' : 'Salvar cartões'}
          </Button>
        ) : (
          <Button onClick={() => void navigate({ to: '/collections' })} variant='outline'>
            Voltar às coleções
          </Button>
        )
      }
      description='Crie cartões com perguntas, respostas ou conceitos sobre o assunto.'
      title='Adicionar cartões'
    >
      <Card>
        <CardHeader>
          <CardTitle>Cartões da coleção</CardTitle>
          <CardDescription>
            Cada cartão terá uma frente e um verso para você revisar.
          </CardDescription>
        </CardHeader>
        <CardContent className='space-y-4'>
          {!collectionId && (
            <p className='text-destructive text-sm' role='alert'>
              Não foi possível identificar a coleção. Volte às coleções e tente novamente.
            </p>
          )}
          {draftWarning && (
            <p aria-live='polite' className='text-muted-foreground text-sm' role='status'>
              {draftWarning}
            </p>
          )}
          {cards.map((card, index) => (
            <div className='rounded-xl border p-4' key={card.id}>
              {cards.length > 1 && (
                <div className='mb-1 flex justify-end'>
                  <Button
                    aria-label={`Remover cartão ${index + 1}`}
                    disabled={isSaving}
                    onClick={() => {
                      setError(undefined)
                      setCards((current) => current.filter(({ id }) => id !== card.id))
                    }}
                    type='button'
                    variant='ghost'
                  >
                    <Trash2 aria-hidden='true' />
                    Remover
                  </Button>
                </div>
              )}
              <div className='grid gap-1 sm:grid-cols-2'>
                <div className='space-y-1'>
                  <Label htmlFor={`card-${card.id}-front`}>Frente {index + 1}</Label>
                  <Input
                    id={`card-${card.id}-front`}
                    onChange={(event) => updateCard(card.id, 'front', event.target.value)}
                    placeholder='Ex.: Qual é a capital do Brasil?'
                    value={card.front}
                  />
                </div>
                <div className='space-y-1'>
                  <Label htmlFor={`card-${card.id}-back`}>Verso {index + 1}</Label>
                  <Input
                    id={`card-${card.id}-back`}
                    onChange={(event) => updateCard(card.id, 'back', event.target.value)}
                    placeholder='Ex.: Brasília.'
                    value={card.back}
                  />
                </div>
              </div>
            </div>
          ))}

          {error && (
            <p className='text-destructive text-sm' role='alert'>
              {error}
            </p>
          )}

          <Button disabled={isSaving} onClick={addCard} type='button' variant='outline'>
            Adicionar outro cartão
          </Button>
        </CardContent>
      </Card>
    </AppPageLayout>
  )
}
