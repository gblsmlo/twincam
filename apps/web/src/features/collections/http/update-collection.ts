import { api } from '@libs/api-client'
import type { Collection, UpdateCollectionRequest } from '@twincam/core/collections'

import { toCollectionsRequestError } from './errors'

export const updateCollection = async (
  collectionId: string,
  payload: UpdateCollectionRequest,
): Promise<Collection> => {
  const { data, error } = await api.collections({ collectionId }).patch(payload)
  if (error) throw toCollectionsRequestError(error)
  return data.collection
}
