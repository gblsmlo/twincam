import { infiniteQueryOptions } from '@tanstack/react-query'
import type { CollectionListResponse, FlashcardListResponse } from '@twincam/core/collections'

import { listCollections } from './http/list-collections'
import { listFlashcards } from './http/list-flashcards'

export const collectionsQueryKey = ['collections'] as const
/** Every list page; its stats move with each answer and each card written. */
export const collectionListsQueryKey = [...collectionsQueryKey, 'list'] as const

export const collectionsQueryOptions = (q?: string) =>
  infiniteQueryOptions({
    getNextPageParam: (lastPage: CollectionListResponse) => lastPage.nextCursor ?? undefined,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => listCollections({ cursor: pageParam, q }),
    queryKey: [...collectionListsQueryKey, q ?? ''] as const,
  })

export const flashcardsQueryOptions = (collectionId: string) =>
  infiniteQueryOptions({
    enabled: collectionId.length > 0,
    getNextPageParam: (lastPage: FlashcardListResponse) => lastPage.nextCursor ?? undefined,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => listFlashcards(collectionId, { cursor: pageParam }),
    queryKey: [...collectionsQueryKey, collectionId, 'flashcards'] as const,
  })
