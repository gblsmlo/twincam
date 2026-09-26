import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type { Collection } from '@twincam/core/collections'
import { Button } from '@twincam/ui/components/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@twincam/ui/components/card'
import { Input } from '@twincam/ui/components/input'
import { BookOpen, Plus } from 'lucide-react'
import { useDeferredValue, useState } from 'react'
import { AppPageLayout } from '../../../layouts/app-page-layout'
import { CollectionCard } from '../components/collection-card'
import { ArchiveCollectionDialog } from '../components/dialogs/archive-collection-dialog'
import { EditCollectionDialog } from '../components/dialogs/edit-collection-dialog'
import { CreateCollectionForm } from '../components/forms/create-collection-form'
import { archiveCollection } from '../http/archive-collection'
import { collectionsQueryKey, collectionsQueryOptions } from '../query-options'

export function CollectionsPage() {
  const queryClient = useQueryClient()
  const [showCreator, setShowCreator] = useState(false)
  const [query, setQuery] = useState('')
  const [collectionToEdit, setCollectionToEdit] = useState<Collection | null>(null)
  const [collectionToArchive, setCollectionToArchive] = useState<Collection | null>(null)
  const deferredQuery = useDeferredValue(query.trim())
  const collectionsQuery = useInfiniteQuery(collectionsQueryOptions(deferredQuery || undefined))
  const collections = collectionsQuery.data?.pages.flatMap((page) => page.items) ?? []
  const archiveMutation = useMutation({
    mutationFn: (collection: Collection) => archiveCollection(collection.id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: collectionsQueryKey })
      setCollectionToArchive(null)
    },
  })

  const confirmArchive = () => {
    if (collectionToArchive) archiveMutation.mutate(collectionToArchive)
  }

  return (
    <AppPageLayout
      actions={
        <Button onClick={() => setShowCreator((visible) => !visible)} variant='outline'>
          <Plus /> Nova coleção
        </Button>
      }
      description='Organize seus cartões por assunto e estude no seu ritmo.'
      title='Coleções'
    >
      {showCreator && (
        <Card>
          <CardHeader>
            <CardTitle>Nova coleção</CardTitle>
            <CardDescription>Escolha um nome e, se quiser, adicione uma descrição.</CardDescription>
          </CardHeader>
          <CardContent>
            <CreateCollectionForm />
          </CardContent>
        </Card>
      )}

      <Input
        aria-label='Buscar coleções'
        className='max-w-md'
        onChange={(event) => setQuery(event.target.value)}
        placeholder='Buscar por nome ou descrição'
        value={query}
      />

      {collectionsQuery.isPending ? (
        <p role='status'>Carregando coleções…</p>
      ) : collectionsQuery.isError && !collectionsQuery.data ? (
        <div className='space-y-2' role='alert'>
          <p className='text-destructive'>Não foi possível carregar as coleções.</p>
          <Button onClick={() => void collectionsQuery.refetch()} variant='outline'>
            Tentar novamente
          </Button>
        </div>
      ) : collections.length > 0 ? (
        <section aria-label='Coleções' className='grid gap-4 md:grid-cols-2 lg:grid-cols-3'>
          {collections.map((collection) => (
            <CollectionCard
              accuracy={collection.stats.accuracy}
              collection={collection}
              flashcardCount={collection.stats.flashcardCount}
              key={collection.id}
              lastStudiedAt={collection.stats.lastStudiedAt}
              onArchive={() => {
                archiveMutation.reset()
                setCollectionToArchive(collection)
              }}
              onEdit={() => setCollectionToEdit(collection)}
            />
          ))}
        </section>
      ) : deferredQuery ? (
        <Card className='border-dashed'>
          <CardContent className='flex min-h-40 flex-col items-center justify-center gap-2 text-center'>
            <p className='font-medium'>Nenhuma coleção corresponde à busca</p>
            <p className='text-muted-foreground text-sm'>Tente outro nome ou descrição.</p>
          </CardContent>
        </Card>
      ) : (
        <Card className='border-dashed'>
          <CardContent className='flex min-h-48 flex-col items-center justify-center gap-2 text-center'>
            <BookOpen aria-hidden='true' className='size-6 text-muted-foreground' />
            <p className='font-medium'>Você ainda não tem coleções</p>
            <p className='text-muted-foreground text-sm'>
              Crie uma coleção para começar a adicionar cartões.
            </p>
          </CardContent>
        </Card>
      )}

      {collectionsQuery.isError && collectionsQuery.data && (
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

      {collectionsQuery.hasNextPage && (
        <div className='space-y-2'>
          {collectionsQuery.isFetchNextPageError && (
            <p className='text-destructive text-sm' role='alert'>
              Não foi possível carregar mais coleções.
            </p>
          )}
          <Button
            disabled={collectionsQuery.isFetchingNextPage}
            onClick={() => void collectionsQuery.fetchNextPage()}
            variant='outline'
          >
            {collectionsQuery.isFetchingNextPage
              ? 'Carregando…'
              : collectionsQuery.isFetchNextPageError
                ? 'Tentar carregar novamente'
                : 'Carregar mais'}
          </Button>
        </div>
      )}

      {collectionToEdit && (
        <EditCollectionDialog
          collection={collectionToEdit}
          onOpenChange={(open) => {
            if (!open) setCollectionToEdit(null)
          }}
        />
      )}

      <ArchiveCollectionDialog
        collection={collectionToArchive}
        errorMessage={archiveMutation.error?.message}
        isArchiving={archiveMutation.isPending}
        onConfirm={confirmArchive}
        onOpenChange={(open) => {
          if (!open) setCollectionToArchive(null)
        }}
      />
    </AppPageLayout>
  )
}
