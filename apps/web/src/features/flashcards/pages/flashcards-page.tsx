import { collectionsQueryOptions, flashcardsQueryOptions } from '@features/collections'
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import type { Flashcard } from '@twincam/core/collections'
import { Button } from '@twincam/ui/components/button'
import { Card, CardContent } from '@twincam/ui/components/card'
import { useState } from 'react'
import { AppPageLayout } from '../../../layouts/app-page-layout'
import { archiveFlashcard } from '../../collections/http/archive-flashcard'
import { collectionListsQueryKey, collectionsQueryKey } from '../../collections/query-options'
import { ArchiveFlashcardDialog } from '../components/dialogs/archive-flashcard-dialog'
import { EditFlashcardDialog } from '../components/dialogs/edit-flashcard-dialog'
import { FlashcardItem } from '../components/flashcard-item'
import { startStudySessionRequest } from '../http/study-sessions'

export function FlashcardsPage({
  collectionId,
}: Readonly<{
  collectionId: string
}>) {
  const queryClient = useQueryClient()
  const [cardToEdit, setCardToEdit] = useState<{ card: Flashcard; collectionId: string } | null>(
    null,
  )
  const [cardToArchive, setCardToArchive] = useState<{
    card: Flashcard
    collectionId: string
  } | null>(null)
  const navigate = useNavigate()
  const collectionsQuery = useInfiniteQuery(collectionsQueryOptions())
  const collections = collectionsQuery.data?.pages.flatMap((page) => page.items) ?? []
  const collection = collections.find((item) => item.id === collectionId)
  const cardsQuery = useInfiniteQuery(flashcardsQueryOptions(collectionId))
  const cards = cardsQuery.data?.pages.flatMap((page) => page.items) ?? []
  const startSession = useMutation({
    mutationFn: (card: Flashcard) =>
      startStudySessionRequest({
        collectionId,
        startingFlashcardId: card.id,
      }),
    onSuccess: async (session) =>
      navigate({ to: '/study/$sessionId', params: { sessionId: session.id } }),
  })
  const archiveMutation = useMutation({
    mutationFn: (input: { card: Flashcard; collectionId: string }) =>
      archiveFlashcard(input.collectionId, input.card.id),
    onSuccess: async (_, input) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: [...collectionsQueryKey, input.collectionId, 'flashcards'],
        }),
        queryClient.invalidateQueries({ queryKey: collectionListsQueryKey }),
      ])
      setCardToArchive(null)
    },
  })

  return (
    <AppPageLayout
      actions={
        <>
          <Button render={<Link to='/flashcards/create' search={{ collectionId }} />}>
            Adicionar cartão
          </Button>
          <Button render={<Link to='/collections' />} variant='outline'>
            Todas as coleções
          </Button>
        </>
      }
      description='Organize os cartões deste assunto e estude no seu ritmo.'
      title={collection?.name ?? 'Coleção'}
    >
      {collectionsQuery.isPending ? (
        <p role='status'>Carregando coleções…</p>
      ) : collectionsQuery.isError && !collectionsQuery.data ? (
        <div className='space-y-2' role='alert'>
          <p className='text-destructive'>Não foi possível carregar as coleções.</p>
          <Button onClick={() => void collectionsQuery.refetch()} variant='outline'>
            Tentar novamente
          </Button>
        </div>
      ) : collections.length === 0 ? (
        <Card className='border-dashed'>
          <CardContent className='flex min-h-48 flex-col items-center justify-center gap-2 text-center'>
            <p className='font-medium'>Crie uma coleção antes de adicionar cartões</p>
            <Button render={<Link to='/collections' />}>Abrir coleções</Button>
          </CardContent>
        </Card>
      ) : (
        <>
          {collectionsQuery.isError && (
            <div className='flex flex-wrap items-center gap-2'>
              <p className='text-destructive text-sm' role='alert'>
                Não foi possível atualizar as coleções. Exibindo os dados disponíveis.
              </p>
              <Button
                disabled={collectionsQuery.isFetching}
                onClick={() => void collectionsQuery.refetch()}
                variant='outline'
              >
                {collectionsQuery.isFetching ? 'Atualizando…' : 'Tentar novamente'}
              </Button>
            </div>
          )}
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

              {cardsQuery.isError && cardsQuery.data && (
                <div className='flex flex-wrap items-center gap-2'>
                  <p className='text-destructive text-sm' role='alert'>
                    Não foi possível atualizar os cartões. Exibindo os dados disponíveis.
                  </p>
                  <Button
                    disabled={cardsQuery.isFetching}
                    onClick={() => void cardsQuery.refetch()}
                    variant='outline'
                  >
                    {cardsQuery.isFetching ? 'Atualizando…' : 'Tentar novamente'}
                  </Button>
                </div>
              )}

              {cardsQuery.isPending ? (
                <p role='status'>Carregando cartões…</p>
              ) : cardsQuery.isError && !cardsQuery.data ? (
                <div className='space-y-2' role='alert'>
                  <p className='text-destructive'>Não foi possível carregar os cartões.</p>
                  <Button onClick={() => void cardsQuery.refetch()} variant='outline'>
                    Tentar novamente
                  </Button>
                </div>
              ) : cards.length > 0 ? (
                <section aria-label='Cartões da coleção' className='grid gap-4 md:grid-cols-2'>
                  {cards.map((card) => (
                    <FlashcardItem
                      card={card}
                      collectionName={collection.name}
                      color={collection.color}
                      disabled={startSession.isPending}
                      key={card.id}
                      onArchive={() => {
                        archiveMutation.reset()
                        setCardToArchive({ card, collectionId: collection.id })
                      }}
                      onEdit={() => setCardToEdit({ card, collectionId: collection.id })}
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
                <div className='space-y-2'>
                  {cardsQuery.isFetchNextPageError && (
                    <p className='text-destructive text-sm' role='alert'>
                      Não foi possível carregar mais cartões.
                    </p>
                  )}
                  <Button
                    disabled={cardsQuery.isFetchingNextPage}
                    onClick={() => void cardsQuery.fetchNextPage()}
                    variant='outline'
                  >
                    {cardsQuery.isFetchingNextPage
                      ? 'Carregando…'
                      : cardsQuery.isFetchNextPageError
                        ? 'Tentar carregar novamente'
                        : 'Carregar mais cartões'}
                  </Button>
                </div>
              )}
            </>
          )}
        </>
      )}

      {cardToEdit && (
        <EditFlashcardDialog
          card={cardToEdit.card}
          collectionId={cardToEdit.collectionId}
          onOpenChange={(open) => {
            if (!open) setCardToEdit(null)
          }}
        />
      )}

      <ArchiveFlashcardDialog
        card={cardToArchive?.card ?? null}
        errorMessage={archiveMutation.error?.message}
        isArchiving={archiveMutation.isPending}
        onConfirm={() => {
          if (cardToArchive) archiveMutation.mutate(cardToArchive)
        }}
        onOpenChange={(open) => {
          if (!open) setCardToArchive(null)
        }}
      />
    </AppPageLayout>
  )
}
