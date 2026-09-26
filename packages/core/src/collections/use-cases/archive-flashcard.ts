import type { DomainError } from '../../errors'
import type { Result } from '../../result'
import type { CollectionsRepository } from '../contracts'

export const archiveFlashcard = (
  input: { collectionId: string; flashcardId: string },
  repository: CollectionsRepository,
): Promise<Result<void, DomainError<'not_found'>>> => repository.archiveFlashcard(input)
