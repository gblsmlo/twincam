import { FlashcardsPage, flashcardsSearchSchema } from '@features/flashcards'
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/(authenticated)/flashcards')({
  validateSearch: flashcardsSearchSchema,
  component: FlashcardsRoute,
})

function FlashcardsRoute() {
  const { collectionId } = Route.useSearch()
  const navigate = Route.useNavigate()

  return (
    <FlashcardsPage
      collectionId={collectionId}
      onCollectionChange={(nextCollectionId) =>
        navigate({ search: nextCollectionId ? { collectionId: nextCollectionId } : {} })
      }
    />
  )
}
