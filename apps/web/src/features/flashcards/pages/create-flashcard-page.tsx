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
import { AppPageLayout } from '../../../layouts/app-page-layout'
import { CreateFlashcardForm } from '../components/forms/create-flashcard-form'

export function CreateFlashcardPage({
  collectionId,
}: Readonly<{
  collectionId: string
}>) {
  const collectionsQuery = useInfiniteQuery(collectionsQueryOptions())
  const collections = collectionsQuery.data?.pages.flatMap((page) => page.items) ?? []
  const collection = collections.find((item) => item.id === collectionId)

  return (
    <AppPageLayout
      width='narrow'
      actions={
        <Button render={<Link to='/flashcards' search={{ collectionId }} />} variant='outline'>
          Voltar aos cartões
        </Button>
      }
      description='Adicione um cartão à coleção selecionada.'
      title='Criar flashcard'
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
          {collectionId && !collection && !collectionsQuery.isFetching ? (
            <p className='text-destructive' role='alert'>
              A coleção selecionada não foi encontrada.
            </p>
          ) : collection ? (
            <Card>
              <CardHeader>
                <CardTitle>Adicionar cartão a {collection.name}</CardTitle>
                <CardDescription>
                  Escreva uma pergunta ou tema na frente e a resposta no verso.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <CreateFlashcardForm collectionId={collection.id} />
              </CardContent>
            </Card>
          ) : null}
        </>
      )}
    </AppPageLayout>
  )
}
