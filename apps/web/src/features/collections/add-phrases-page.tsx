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
import { AppPageHeader } from '../../components/app-page-header'
import { createFlashcard } from './http/create-flashcard'
import { collectionsQueryKey } from './query-options'

type PhraseDraft = {
  english: string
  id: number
  portuguese: string
}

const emptyPhrase = (id: number): PhraseDraft => ({ english: '', id, portuguese: '' })

export function AddPhrasesPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { collectionId } = useSearch({ from: '/(authenticated)/new-deck-phrases' })
  const [phrases, setPhrases] = useState<PhraseDraft[]>([emptyPhrase(1)])
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string>()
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
              typeof item.portuguese === 'string' &&
              typeof item.english === 'string',
          )
        ) {
          setPhrases(parsed as PhraseDraft[])
        }
      }
    } catch {
      sessionStorage.removeItem(draftKey)
    }
    setDraftsLoaded(true)
  }, [collectionId, draftKey])

  useEffect(() => {
    if (draftsLoaded && collectionId) sessionStorage.setItem(draftKey, JSON.stringify(phrases))
  }, [collectionId, draftKey, draftsLoaded, phrases])

  function updatePhrase(id: number, field: 'english' | 'portuguese', value: string) {
    setPhrases((current) =>
      current.map((phrase) => (phrase.id === id ? { ...phrase, [field]: value } : phrase)),
    )
  }

  function addPhrase() {
    setPhrases((current) => [
      ...current,
      emptyPhrase(Math.max(0, ...current.map(({ id }) => id)) + 1),
    ])
  }

  async function savePhrases() {
    if (!collectionId) {
      setError('Não foi possível identificar o deck. Volte à biblioteca e tente novamente.')
      return
    }
    const drafts = phrases.filter((phrase) => phrase.portuguese.trim() || phrase.english.trim())
    const incomplete = drafts.some((phrase) => !phrase.portuguese.trim() || !phrase.english.trim())
    if (incomplete) {
      setError('Preencha os dois idiomas em cada cartão ou apague o campo incompleto.')
      return
    }
    if (drafts.length === 0) {
      sessionStorage.removeItem(draftKey)
      void navigate({ to: '/flashcards', search: { collectionId } })
      return
    }

    setIsSaving(true)
    setError(undefined)
    const results = await Promise.allSettled(
      drafts.map((phrase) =>
        createFlashcard(collectionId, {
          english: phrase.english.trim(),
          portuguese: phrase.portuguese.trim(),
        }),
      ),
    )
    const savedIds = new Set(
      results.flatMap((result, index) =>
        result.status === 'fulfilled' ? [drafts[index]?.id] : [],
      ),
    )
    setPhrases((current) => {
      const remaining = current.filter((phrase) => !savedIds.has(phrase.id))
      return remaining.length > 0
        ? remaining
        : [emptyPhrase(Math.max(0, ...current.map(({ id }) => id)) + 1)]
    })
    await queryClient.invalidateQueries({
      queryKey: [...collectionsQueryKey, collectionId, 'flashcards'],
    })
    setIsSaving(false)

    if (results.some((result) => result.status === 'rejected')) {
      setError(
        'Alguns cartões não foram salvos. Os que falharam continuam aqui para tentar de novo.',
      )
      return
    }
    sessionStorage.removeItem(draftKey)
    void navigate({ to: '/flashcards', search: { collectionId } })
  }

  return (
    <main className='mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 overflow-y-auto p-4 sm:p-6 lg:p-8'>
      <AppPageHeader
        actions={
          <Button disabled={isSaving || !collectionId} onClick={savePhrases}>
            {isSaving ? 'Salvando…' : 'Salvar cartões'}
          </Button>
        }
        description='Adicione pares em Português e Inglês para começar a estudar.'
        title='Adicionar frases'
      />

      <Card>
        <CardHeader>
          <CardTitle>Frases do deck</CardTitle>
          <CardDescription>
            Cada cartão é salvo no deck antes de você voltar à biblioteca.
          </CardDescription>
        </CardHeader>
        <CardContent className='space-y-4'>
          {phrases.map((phrase, index) => (
            <div className='rounded-xl border p-4' key={phrase.id}>
              {phrases.length > 1 && (
                <div className='mb-1 flex justify-end'>
                  <Button
                    aria-label={`Remover frase ${index + 1}`}
                    disabled={isSaving}
                    onClick={() =>
                      setPhrases((current) => current.filter(({ id }) => id !== phrase.id))
                    }
                    size='sm'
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
                  <Label htmlFor={`phrase-${phrase.id}-portuguese`}>Português {index + 1}</Label>
                  <Input
                    aria-label={`Frase em Português ${index + 1}`}
                    id={`phrase-${phrase.id}-portuguese`}
                    onChange={(event) => updatePhrase(phrase.id, 'portuguese', event.target.value)}
                    placeholder='Ex.: Bom dia'
                    value={phrase.portuguese}
                  />
                </div>
                <div className='space-y-1'>
                  <Label htmlFor={`phrase-${phrase.id}-english`}>Inglês {index + 1}</Label>
                  <Input
                    aria-label={`Frase em Inglês ${index + 1}`}
                    id={`phrase-${phrase.id}-english`}
                    onChange={(event) => updatePhrase(phrase.id, 'english', event.target.value)}
                    placeholder='Ex.: Good morning'
                    value={phrase.english}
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

          <Button disabled={isSaving} onClick={addPhrase} type='button' variant='outline'>
            Adicionar outra frase
          </Button>
        </CardContent>
      </Card>
    </main>
  )
}
