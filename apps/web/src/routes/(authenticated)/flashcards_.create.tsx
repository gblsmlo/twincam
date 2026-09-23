import { CreateFlashcardPage, flashcardsSearchSchema } from '@features/flashcards'
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/(authenticated)/flashcards_/create')({
  validateSearch: flashcardsSearchSchema,
  component: CreateFlashcardRoute,
})

function CreateFlashcardRoute() {
  const { collectionId } = Route.useSearch()
  const navigate = Route.useNavigate()

  return (
    <CreateFlashcardPage
      collectionId={collectionId}
      onCollectionChange={(nextCollectionId) =>
        navigate({ search: nextCollectionId ? { collectionId: nextCollectionId } : {} })
      }
    />
  )
}
