import type { DomainError } from '../../errors'
import type { Result } from '../../result'
import type { CollectionsRepository } from '../contracts'
import type { Flashcard, UpdateFlashcardRequest } from '../schemas'

export type UpdateFlashcardCommand = UpdateFlashcardRequest & {
  collectionId: string
  flashcardId: string
}

export const updateFlashcard = (
  command: UpdateFlashcardCommand,
  repository: CollectionsRepository,
): Promise<Result<Flashcard, DomainError<'not_found'>>> => {
  const { collectionId, flashcardId, notes, ...fields } = command
  return repository.updateFlashcard({
    ...fields,
    collectionId,
    flashcardId,
    ...(notes !== undefined ? { notes: notes || null } : {}),
  })
}
