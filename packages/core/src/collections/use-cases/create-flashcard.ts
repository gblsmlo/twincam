import type { DomainError } from '../../errors'
import type { Result } from '../../result'
import type { CollectionsRepository } from '../contracts'
import type { CreateFlashcardRequest, Flashcard } from '../schemas'

export type CreateFlashcardCommand = CreateFlashcardRequest & {
  collectionId: string
}

export type CreateFlashcardDependencies = {
  generateId: () => string
  repository: CollectionsRepository
}

export const createFlashcard = async (
  command: CreateFlashcardCommand,
  { generateId, repository }: CreateFlashcardDependencies,
): Promise<Result<Flashcard, DomainError<'not_found'>>> =>
  repository.createFlashcard({
    collectionId: command.collectionId,
    back: command.back.trim(),
    notes: command.notes?.trim() || undefined,
    flashcardId: generateId(),
    front: command.front.trim(),
  })
