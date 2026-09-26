import { api } from '@libs/api-client'

import { toCollectionsRequestError } from './errors'

export const archiveFlashcard = async (
  collectionId: string,
  flashcardId: string,
): Promise<void> => {
  const result = await api.collections({ collectionId }).flashcards({ flashcardId }).delete()
  if (result.error) throw toCollectionsRequestError(result.error)
}
