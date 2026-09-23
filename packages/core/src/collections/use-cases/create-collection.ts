import type { CollectionsRepository } from '../contracts'
import type { Collection } from '../schemas'

export type CreateCollectionCommand = {
  actorUserId: string
  description?: string
  name: string
}

export type CreateCollectionDependencies = {
  generateId: () => string
  repository: CollectionsRepository
}

export const createCollection = async (
  command: CreateCollectionCommand,
  { generateId, repository }: CreateCollectionDependencies,
): Promise<Collection> => {
  return repository.createCollection({
    collectionId: generateId(),
    createdByUserId: command.actorUserId,
    description: command.description?.trim() || null,
    name: command.name.trim(),
  })
}
