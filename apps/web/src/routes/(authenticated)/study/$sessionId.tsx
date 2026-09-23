import { StudySessionPage } from '@features/flashcards'
import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'

export const Route = createFileRoute('/(authenticated)/study/$sessionId')({
  params: z.object({ sessionId: z.string().min(1) }),
  component: StudySessionRoute,
})

function StudySessionRoute() {
  const { sessionId } = Route.useParams()
  return <StudySessionPage sessionId={sessionId} />
}
