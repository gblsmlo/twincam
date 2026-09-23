import { api } from '@libs/api-client'
import type { CollectionListQuery, CollectionListResponse } from '@twincam/core/collections'

import { toCollectionsRequestError } from './errors'

export const listCollections = async (
  query: CollectionListQuery,
): Promise<CollectionListResponse> => {
  const { data, error } = await api.collections.get({ query })
  if (error) throw toCollectionsRequestError(error)
  return data
}
