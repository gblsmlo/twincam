import type { Decorator } from '@storybook/react-vite'
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import { SidebarInset, SidebarProvider } from '@twincam/ui/components/sidebar'
import type { CSSProperties } from 'react'

import { StudyStatusProvider } from '../../../web/src/libs/study-status'

const APP_PATHS = [
  '/dashboard',
  '/collections',
  '/notifications',
  '/projects',
  '/organization',
  '/flashcards',
  '/new-collection',
] as const

const shellStyle = {
  '--header-height': 'calc(var(--spacing) * 12)',
  '--sidebar-width': 'calc(var(--spacing) * 72)',
} as CSSProperties

/**
 * Mounts a piece of the authenticated chrome the way `AppLayout` does, without
 * the sidebar: the providers the header reads and a memory router holding the
 * app destinations. The story renders at the root so every destination keeps
 * it on screen, and `parameters.appPath` picks the initial location.
 */
export const withAppShell: Decorator = (Story, context) => {
  const initialPath: string = context.parameters.appPath ?? '/dashboard'
  const rootRoute = createRootRoute({
    component: () => (
      <StudyStatusProvider>
        <SidebarProvider style={shellStyle}>
          <SidebarInset>
            <Story />
            <Outlet />
          </SidebarInset>
        </SidebarProvider>
      </StudyStatusProvider>
    ),
  })
  const destinations = APP_PATHS.map((path) =>
    createRoute({ component: () => null, getParentRoute: () => rootRoute, path }),
  )
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: [initialPath] }),
    routeTree: rootRoute.addChildren(destinations),
  })

  return <RouterProvider router={router} />
}
