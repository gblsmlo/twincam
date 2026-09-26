import { collectionsQueryOptions, flashcardsQueryOptions } from '@features/collections'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import type { Collection, CollectionSummary, Flashcard } from '@twincam/core/collections'
import type { ComponentType } from 'react'

export const collectionStoryFixture: Collection = {
  createdAt: '2026-09-22T12:00:00.000Z',
  color: 'gray',
  description: 'Personagens, feitiços e histórias do mundo bruxo.',
  id: 'collection-story',
  language: null,
  name: 'Harry Potter',
  updatedAt: '2026-09-22T12:00:00.000Z',
}

export const collectionSummaryStoryFixture: CollectionSummary = {
  ...collectionStoryFixture,
  stats: { accuracy: 86, flashcardCount: 24, lastStudiedAt: '2026-09-23T18:00:00.000Z' },
}

export const flashcardStoryFixtures: readonly Flashcard[] = [
  {
    createdAt: '2026-09-22T12:00:00.000Z',
    back: 'Alvo Dumbledore.',
    notes: 'Personagens',
    id: 'flashcard-story-1',
    front: 'Quem é o diretor de Hogwarts durante a maior parte da série?',
  },
]

/** Hydrates server state and route destinations for the real page composition. */
export function withCollectionsStorySurface(Story: ComponentType) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } })
  queryClient.setQueryData(collectionsQueryOptions().queryKey, {
    pages: [{ items: [collectionSummaryStoryFixture], nextCursor: null }],
    pageParams: [undefined],
  })
  queryClient.setQueryData(flashcardsQueryOptions(collectionStoryFixture.id).queryKey, {
    pages: [{ items: [...flashcardStoryFixtures], nextCursor: null }],
    pageParams: [undefined],
  })

  const rootRoute = createRootRoute({ component: () => <Outlet /> })
  const storyRoute = createRoute({
    component: () => <Story />,
    getParentRoute: () => rootRoute,
    path: '/',
  })
  const destinations = ['/collections', '/flashcards'].map((path) =>
    createRoute({ component: () => null, getParentRoute: () => rootRoute, path }),
  )
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ['/'] }),
    routeTree: rootRoute.addChildren([storyRoute, ...destinations]),
  })

  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  )
}
