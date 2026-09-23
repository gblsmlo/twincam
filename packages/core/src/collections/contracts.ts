import type { DomainError } from '../errors'
import type { Result } from '../result'
import type {
  Collection,
  CollectionListQuery,
  CollectionListResponse,
  CreateCollectionRequest,
  CreateFlashcardRequest,
  Flashcard,
  FlashcardListQuery,
  FlashcardListResponse,
} from './schemas'

export type CollectionsRepository = {
  createCollection(input: CreateCollectionInput): Promise<Collection>
  createFlashcard(input: CreateFlashcardInput): Promise<Result<Flashcard, DomainError<'not_found'>>>
  listCollections(
    filter: CollectionListQuery,
  ): Promise<Result<CollectionListResponse, DomainError<'validation'>>>
  listFlashcards(input: {
    collectionId: string
    filter: FlashcardListQuery
  }): Promise<Result<FlashcardListResponse, DomainError<'not_found' | 'validation'>>>
}

export type CreateCollectionInput = Omit<CreateCollectionRequest, 'description'> & {
  collectionId: string
  createdByUserId: string
  description: string | null
}

export type CreateFlashcardInput = CreateFlashcardRequest & {
  collectionId: string
  flashcardId: string
}
