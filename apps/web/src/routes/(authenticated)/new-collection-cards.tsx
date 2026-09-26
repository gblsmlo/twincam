import { AddCardsPage } from '@features/collections'
import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'

export const Route = createFileRoute('/(authenticated)/new-collection-cards')({
  validateSearch: z.object({ collectionId: z.string().min(1) }),
  component: AddCollectionCardsRoute,
})

function AddCollectionCardsRoute() {
  return <AddCardsPage />
}
