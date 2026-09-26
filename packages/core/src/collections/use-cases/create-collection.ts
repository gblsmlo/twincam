import type { CollectionsRepository } from '../contracts'
import type { Collection, CreateCollectionRequest } from '../schemas'

export type CreateCollectionCommand = CreateCollectionRequest & {
  actorUserId: string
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
    color: command.color,
    createdByUserId: command.actorUserId,
    description: command.description?.trim() || null,
    language: command.language ?? null,
    name: command.name.trim(),
  })
}
