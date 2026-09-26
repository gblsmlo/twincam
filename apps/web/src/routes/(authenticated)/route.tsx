import { loadAuthenticatedRoute } from '@features/auth/route-guard'
import { Outlet, createFileRoute } from '@tanstack/react-router'
import { clientEnv } from '@twincam/infra-env/client'
import { AppLayout } from '../../layouts'

export const Route = createFileRoute('/(authenticated)')({
  beforeLoad: ({ location }) => loadAuthenticatedRoute(location.href),
  component: AuthenticatedRoute,
})

function AuthenticatedRoute() {
  const { currentOrganization, currentUser } = Route.useRouteContext()

  return (
    <AppLayout
      environment={clientEnv.VITE_APP_ENV}
      organizationName={currentOrganization?.name}
      userName={currentUser.name}
    >
      <Outlet />
    </AppLayout>
  )
}
