import type { DomainError } from '../../errors'
import type { Result } from '../../result'
import type { CollectionsRepository } from '../contracts'

export const archiveCollection = (
  collectionId: string,
  repository: CollectionsRepository,
): Promise<Result<void, DomainError<'not_found'>>> => repository.archiveCollection(collectionId)
