import { api } from '@libs/api-client'
import type { Flashcard, UpdateFlashcardRequest } from '@twincam/core/collections'

import { toCollectionsRequestError } from './errors'

export const updateFlashcard = async (
  collectionId: string,
  flashcardId: string,
  payload: UpdateFlashcardRequest,
): Promise<Flashcard> => {
  const { data, error } = await api
    .collections({ collectionId })
    .flashcards({ flashcardId })
    .patch(payload)
  if (error) throw toCollectionsRequestError(error)
  return data.flashcard
}
