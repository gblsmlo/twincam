import { api } from '@libs/api-client'
import type { FlashcardListQuery, FlashcardListResponse } from '@twincam/core/collections'

import { toCollectionsRequestError } from './errors'

export const listFlashcards = async (
  collectionId: string,
  query: FlashcardListQuery,
): Promise<FlashcardListResponse> => {
  const { data, error } = await api.collections({ collectionId }).flashcards.get({ query })
  if (error) throw toCollectionsRequestError(error)
  return data
}
