import { api } from '@libs/api-client'

import { toCollectionsRequestError } from './errors'

export const archiveCollection = async (collectionId: string): Promise<void> => {
  const result = await api.collections({ collectionId }).delete()
  if (result.error) throw toCollectionsRequestError(result.error)
}
