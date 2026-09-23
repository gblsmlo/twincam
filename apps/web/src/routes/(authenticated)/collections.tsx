import { CollectionsPage } from '@features/collections'
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/(authenticated)/collections')({
  component: CollectionsRoute,
})

function CollectionsRoute() {
  return <CollectionsPage />
}
