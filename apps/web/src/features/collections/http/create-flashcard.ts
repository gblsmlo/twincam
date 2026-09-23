import { api, edenCreated } from '@libs/api-client'
import {
  type CreateFlashcardRequest,
  type Flashcard,
  flashcardResponseSchema,
} from '@twincam/core/collections'

import { CollectionsRequestError, toCollectionsRequestError } from './errors'

export const createFlashcard = async (
  collectionId: string,
  payload: CreateFlashcardRequest,
): Promise<Flashcard> => {
  const result = await api.collections({ collectionId }).flashcards.post(payload)
  const { data, error } = edenCreated<unknown>(result)
  if (error) throw toCollectionsRequestError(error)

  const parsed = flashcardResponseSchema.safeParse(data)
  if (!parsed.success) {
    throw new CollectionsRequestError(
      'O cartão foi criado, mas a resposta do servidor não pôde ser lida. Atualize a lista.',
      'invalid_success_response',
      result.status,
    )
  }
  return parsed.data.flashcard
}
