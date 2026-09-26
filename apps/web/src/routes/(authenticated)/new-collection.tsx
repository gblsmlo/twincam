import { CreateCollectionPage } from '@features/collections'
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/(authenticated)/new-collection')({
  component: CreateCollectionRoute,
})

function CreateCollectionRoute() {
  return <CreateCollectionPage />
}
