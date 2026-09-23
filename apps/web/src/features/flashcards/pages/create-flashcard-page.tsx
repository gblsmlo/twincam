import { collectionsQueryOptions } from '@features/collections'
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
import { AppPageHeader } from '../../../components/app-page-header'
import { CreateFlashcardForm } from '../components/forms/create-flashcard-form'

export function CreateFlashcardPage({
  collectionId,
  onCollectionChange,
}: Readonly<{
  collectionId?: string
  onCollectionChange: (collectionId?: string) => void
}>) {
  const collectionsQuery = useInfiniteQuery(collectionsQueryOptions())
  const collections = collectionsQuery.data?.pages.flatMap((page) => page.items) ?? []
  const selectedCollectionId = collectionId ?? collections[0]?.id
  const collection = collections.find((item) => item.id === selectedCollectionId)

  return (
    <main className='mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 overflow-y-auto p-4 sm:p-6 lg:p-8'>
      <AppPageHeader
        actions={
          <Button
            render={
              <Link
                to='/flashcards'
                search={selectedCollectionId ? { collectionId: selectedCollectionId } : {}}
              />
            }
            variant='outline'
          >
            Voltar aos cartões
          </Button>
        }
        description='Adicione um cartão à coleção selecionada.'
        title='Criar flashcard'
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

          {collectionId && !collection && !collectionsQuery.isFetching ? (
            <p className='text-destructive' role='alert'>
              A coleção selecionada não foi encontrada.
            </p>
          ) : collection ? (
            <Card>
              <CardHeader>
                <CardTitle>Adicionar cartão a {collection.name}</CardTitle>
                <CardDescription>
                  Informe o texto em português e a tradução em inglês.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <CreateFlashcardForm collectionId={collection.id} />
              </CardContent>
            </Card>
          ) : null}
        </>
      )}
    </main>
  )
}
