import { api } from '@libs/api-client'
import type { Flashcard, UpdateFlashcardRequest } from '@twincam/core/collections'
import { flashcardResponseSchema } from '@twincam/core/collections'

import { CollectionsRequestError, toCollectionsRequestError } from './errors'

export const updateFlashcard = async (
  collectionId: string,
  flashcardId: string,
  payload: UpdateFlashcardRequest,
): Promise<Flashcard> => {
  const result = await api.collections({ collectionId }).flashcards({ flashcardId }).patch(payload)
  if (result.error) throw toCollectionsRequestError(result.error)
  const parsed = flashcardResponseSchema.safeParse(result.data)
  if (!parsed.success) {
    throw new CollectionsRequestError(
      'O cartão foi atualizado, mas a resposta do servidor não pôde ser lida.',
      'invalid_success_response',
      result.status,
    )
  }
  return parsed.data.flashcard
}
