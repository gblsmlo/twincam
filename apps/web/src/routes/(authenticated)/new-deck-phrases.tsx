import { AddPhrasesPage } from '@features/collections'
import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'

export const Route = createFileRoute('/(authenticated)/new-deck-phrases')({
  validateSearch: z.object({ collectionId: z.string().min(1) }),
  component: AddPhrasesRoute,
})

function AddPhrasesRoute() {
  return <AddPhrasesPage />
}
