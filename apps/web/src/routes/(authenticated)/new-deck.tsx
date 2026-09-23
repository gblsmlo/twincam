import { CreateDeckPage } from '@features/collections'
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/(authenticated)/new-deck')({
  component: CreateDeckRoute,
})

function CreateDeckRoute() {
  return <CreateDeckPage />
}
