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
    english: command.english.trim(),
    example: command.example?.trim() || undefined,
    flashcardId: generateId(),
    portuguese: command.portuguese.trim(),
  })
