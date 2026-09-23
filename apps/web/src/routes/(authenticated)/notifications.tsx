import { NotificationsPage } from '@features/notifications'
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/(authenticated)/notifications')({
  component: NotificationsRoute,
})

function NotificationsRoute() {
  return <NotificationsPage />
}
