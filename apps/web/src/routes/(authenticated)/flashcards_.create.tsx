import { CreateFlashcardPage, flashcardsSearchSchema } from '@features/flashcards'
import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/(authenticated)/flashcards_/create')({
  beforeLoad: ({ search }) => {
    if (!search.collectionId) throw redirect({ to: '/collections' })
  },
  validateSearch: flashcardsSearchSchema,
  component: CreateFlashcardRoute,
})

function CreateFlashcardRoute() {
  const { collectionId } = Route.useSearch()
  return <CreateFlashcardPage collectionId={collectionId ?? ''} />
}
