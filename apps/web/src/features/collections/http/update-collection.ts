import { api } from '@libs/api-client'
import type { Collection, UpdateCollectionRequest } from '@twincam/core/collections'
import { collectionResponseSchema } from '@twincam/core/collections'

import { CollectionsRequestError, toCollectionsRequestError } from './errors'

export const updateCollection = async (
  collectionId: string,
  payload: UpdateCollectionRequest,
): Promise<Collection> => {
  const result = await api.collections({ collectionId }).patch(payload)
  if (result.error) throw toCollectionsRequestError(result.error)
  const parsed = collectionResponseSchema.safeParse(result.data)
  if (!parsed.success) {
    throw new CollectionsRequestError(
      'A coleção foi atualizada, mas a resposta do servidor não pôde ser lida.',
      'invalid_success_response',
      result.status,
    )
  }
  return parsed.data.collection
}
