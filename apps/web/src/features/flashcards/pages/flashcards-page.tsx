import { collectionsQueryOptions, flashcardsQueryOptions } from '@features/collections'
import { useInfiniteQuery, useMutation } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import type { Flashcard } from '@twincam/core/collections'
import { Button } from '@twincam/ui/components/button'
import { Card, CardContent } from '@twincam/ui/components/card'
import { AppPageHeader } from '../../../components/app-page-header'
import { FlashcardItem } from '../components/flashcard-item'
import { startStudySessionRequest } from '../http/study-sessions'

export function FlashcardsPage({
  collectionId,
  onCollectionChange,
}: Readonly<{
  collectionId?: string
  onCollectionChange: (collectionId?: string) => void
}>) {
  const navigate = useNavigate()
  const collectionsQuery = useInfiniteQuery(collectionsQueryOptions())
  const collections = collectionsQuery.data?.pages.flatMap((page) => page.items) ?? []
  const selectedCollectionId = collectionId ?? collections[0]?.id
  const collection = collections.find((item) => item.id === selectedCollectionId)
  const cardCollectionId = collection?.id ?? ''
  const cardsQuery = useInfiniteQuery(flashcardsQueryOptions(selectedCollectionId ?? ''))
  const cards = cardsQuery.data?.pages.flatMap((page) => page.items) ?? []
  const startSession = useMutation({
    mutationFn: (card: Flashcard) =>
      startStudySessionRequest({
        collectionId: cardCollectionId,
        startingFlashcardId: card.id,
      }),
    onSuccess: async (session) =>
      navigate({ to: '/study/$sessionId', params: { sessionId: session.id } }),
  })

  return (
    <main className='mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 overflow-y-auto p-4 sm:p-6 lg:p-8'>
      <AppPageHeader
        actions={
          <>
            {selectedCollectionId && (
              <Button
                render={
                  <Link to='/flashcards/create' search={{ collectionId: selectedCollectionId }} />
                }
              >
                Criar cartão
              </Button>
            )}
            <Button render={<Link to='/collections' />} variant='outline'>
              Gerenciar coleções
            </Button>
          </>
        }
        description='Revise os cartões de uma coleção por vez.'
        title='Seus flashcards'
      />

      {collectionsQuery.isPending ? (
        <p role='status'>Carregando coleções…</p>
      ) : collectionsQuery.isError ? (
        <p className='text-destructive' role='alert'>
          Não foi possível carregar as coleções.
        </p>
      ) : collections.length === 0 ? (
        <Card className='border-dashed'>
          <CardContent className='flex min-h-48 flex-col items-center justify-center gap-2 text-center'>
            <p className='font-medium'>Crie uma coleção antes de adicionar cartões</p>
            <Button render={<Link to='/collections' />}>Abrir coleções</Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <label className='max-w-md space-y-2 text-sm font-medium'>
            Coleção
            <select
              className='flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm'
              onChange={(event) => onCollectionChange(event.target.value)}
              value={selectedCollectionId ?? ''}
            >
              {collections.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>

          {collectionId && !collection && !collectionsQuery.isFetching && (
            <p className='text-destructive' role='alert'>
              A coleção selecionada não foi encontrada.
            </p>
          )}

          {collection && (
            <>
              <div className='flex flex-wrap items-end justify-between gap-3'>
                <div>
                  <h2 className='font-semibold text-xl'>Cartões da coleção</h2>
                  <p className='text-muted-foreground text-sm'>
                    {collection.description || 'Sem descrição'}
                  </p>
                </div>
              </div>

              {startSession.isError && (
                <p className='text-destructive text-sm' role='alert'>
                  {startSession.error.message || 'Não foi possível iniciar a sessão.'}
                </p>
              )}

              {cardsQuery.isPending ? (
                <p role='status'>Carregando cartões…</p>
              ) : cardsQuery.isError ? (
                <p className='text-destructive' role='alert'>
                  Não foi possível carregar os cartões.
                </p>
              ) : cards.length > 0 ? (
                <section aria-label='Cartões da coleção' className='grid gap-4 md:grid-cols-2'>
                  {cards.map((card) => (
                    <FlashcardItem
                      card={card}
                      color={collection.color}
                      disabled={startSession.isPending}
                      key={card.id}
                      onStudy={() => startSession.mutate(card)}
                    />
                  ))}
                </section>
              ) : (
                <Card className='border-dashed'>
                  <CardContent className='flex min-h-40 flex-col items-center justify-center gap-2 text-center'>
                    <p className='font-medium'>Esta coleção ainda não tem cartões</p>
                    <Button
                      render={
                        <Link to='/flashcards/create' search={{ collectionId: collection.id }} />
                      }
                      variant='outline'
                    >
                      Criar o primeiro cartão
                    </Button>
                  </CardContent>
                </Card>
              )}

              {cardsQuery.hasNextPage && (
                <Button
                  disabled={cardsQuery.isFetchingNextPage}
                  onClick={() => cardsQuery.fetchNextPage()}
                  variant='outline'
                >
                  {cardsQuery.isFetchingNextPage ? 'Carregando…' : 'Carregar mais cartões'}
                </Button>
              )}
            </>
          )}
        </>
      )}
    </main>
  )
}
