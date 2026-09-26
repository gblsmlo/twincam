import type { DomainError } from '../../errors'
import type { Result } from '../../result'
import type { CollectionsRepository } from '../contracts'
import type { Collection, UpdateCollectionRequest } from '../schemas'

export type UpdateCollectionCommand = UpdateCollectionRequest & { collectionId: string }

export const updateCollection = (
  command: UpdateCollectionCommand,
  repository: CollectionsRepository,
): Promise<Result<Collection, DomainError<'not_found'>>> => {
  const { collectionId, description, ...fields } = command
  return repository.updateCollection({
    ...fields,
    collectionId,
    ...(description !== undefined ? { description: description || null } : {}),
  })
}
