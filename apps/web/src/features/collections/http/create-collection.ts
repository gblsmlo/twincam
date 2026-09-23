import { api, edenCreated } from '@libs/api-client'
import {
  type Collection,
  type CreateCollectionRequest,
  collectionResponseSchema,
} from '@twincam/core/collections'

import { CollectionsRequestError, toCollectionsRequestError } from './errors'

export const createCollection = async (payload: CreateCollectionRequest): Promise<Collection> => {
  const result = await api.collections.post(payload)
  const { data, error } = edenCreated<unknown>(result)
  if (error) throw toCollectionsRequestError(error)

  const parsed = collectionResponseSchema.safeParse(data)
  if (!parsed.success) {
    throw new CollectionsRequestError(
      'A coleção foi criada, mas a resposta do servidor não pôde ser lida. Atualize a lista.',
      'invalid_success_response',
      result.status,
    )
  }
  return parsed.data.collection
}
