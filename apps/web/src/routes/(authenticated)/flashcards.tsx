import { FlashcardsPage, flashcardsSearchSchema } from '@features/flashcards'
import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/(authenticated)/flashcards')({
  beforeLoad: ({ search }) => {
    if (!search.collectionId) throw redirect({ to: '/collections' })
  },
  validateSearch: flashcardsSearchSchema,
  component: FlashcardsRoute,
})

function FlashcardsRoute() {
  const { collectionId } = Route.useSearch()
  return <FlashcardsPage collectionId={collectionId ?? ''} />
}
