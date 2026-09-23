import { useInfiniteQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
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

import { AppPageHeader } from '../../../components/app-page-header'
import { CreateCollectionForm } from '../components/forms/create-collection-form'
import { deckColors } from '../deck-colors'
import { collectionsQueryOptions } from '../query-options'

export function CollectionsPage() {
  const [showCreator, setShowCreator] = useState(false)
  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query.trim())
  const collectionsQuery = useInfiniteQuery(collectionsQueryOptions(deferredQuery || undefined))
  const collections = collectionsQuery.data?.pages.flatMap((page) => page.items) ?? []

  return (
    <main className='mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 sm:p-6 lg:p-8'>
      <AppPageHeader
        actions={
          <Button onClick={() => setShowCreator((visible) => !visible)} variant='outline'>
            <Plus /> Nova coleção
          </Button>
        }
        description='Organize seus cartões por assunto e estude no seu ritmo.'
        title='Coleções'
      />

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
        aria-label='Buscar decks'
        className='max-w-md'
        onChange={(event) => setQuery(event.target.value)}
        placeholder='Buscar por nome ou descrição'
        value={query}
      />

      {collectionsQuery.isPending ? (
        <p role='status'>Carregando coleções…</p>
      ) : collectionsQuery.isError ? (
        <p className='text-destructive' role='alert'>
          Não foi possível carregar as coleções.
        </p>
      ) : collections.length > 0 ? (
        <section aria-label='Coleções' className='grid gap-4 md:grid-cols-2 lg:grid-cols-3'>
          {collections.map((collection) => (
            <Card className='flex flex-col' key={collection.id}>
              <CardHeader>
                <div
                  className='mb-2 flex size-11 items-center justify-center rounded-xl border'
                  style={{
                    backgroundColor: `${deckColors[collection.color].background}80`,
                    borderColor: deckColors[collection.color].border,
                  }}
                >
                  <BookOpen aria-hidden='true' className='size-5 text-foreground' />
                </div>
                <CardTitle>{collection.name}</CardTitle>
                <CardDescription>{collection.description || 'Sem descrição'}</CardDescription>
              </CardHeader>
              <CardContent className='mt-auto'>
                <Button
                  className='w-full'
                  render={<Link to='/flashcards' search={{ collectionId: collection.id }} />}
                >
                  Estudar coleção
                </Button>
              </CardContent>
            </Card>
          ))}
        </section>
      ) : deferredQuery ? (
        <Card className='border-dashed'>
          <CardContent className='flex min-h-40 flex-col items-center justify-center gap-2 text-center'>
            <p className='font-medium'>Nenhum deck corresponde à busca</p>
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

      {collectionsQuery.hasNextPage && (
        <Button
          disabled={collectionsQuery.isFetchingNextPage}
          onClick={() => collectionsQuery.fetchNextPage()}
          variant='outline'
        >
          {collectionsQuery.isFetchingNextPage ? 'Carregando…' : 'Carregar mais'}
        </Button>
      )}
    </main>
  )
}
