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
  UpdateCollectionRequest,
  UpdateFlashcardRequest,
} from './schemas'

export type CollectionsRepository = {
  archiveCollection(collectionId: string): Promise<Result<void, DomainError<'not_found'>>>
  archiveFlashcard(input: {
    collectionId: string
    flashcardId: string
  }): Promise<Result<void, DomainError<'not_found'>>>
  createCollection(input: CreateCollectionInput): Promise<Collection>
  createFlashcard(input: CreateFlashcardInput): Promise<Result<Flashcard, DomainError<'not_found'>>>
  listCollections(input: {
    filter: CollectionListQuery
    /** Whose answers shape accuracy and last-studied; the actor, never client input. */
    viewerUserId: string
  }): Promise<Result<CollectionListResponse, DomainError<'validation'>>>
  listFlashcards(input: {
    collectionId: string
    filter: FlashcardListQuery
  }): Promise<Result<FlashcardListResponse, DomainError<'not_found' | 'validation'>>>
  updateCollection(
    input: UpdateCollectionInput,
  ): Promise<Result<Collection, DomainError<'not_found'>>>
  updateFlashcard(input: UpdateFlashcardInput): Promise<Result<Flashcard, DomainError<'not_found'>>>
}

export type CreateCollectionInput = Omit<CreateCollectionRequest, 'description' | 'language'> & {
  collectionId: string
  createdByUserId: string
  description: string | null
  language: Collection['language']
}

export type CreateFlashcardInput = CreateFlashcardRequest & {
  collectionId: string
  flashcardId: string
}

export type UpdateCollectionInput = Omit<UpdateCollectionRequest, 'description'> & {
  collectionId: string
  description?: string | null
}
export type UpdateFlashcardInput = Omit<UpdateFlashcardRequest, 'notes'> & {
  collectionId: string
  notes?: string | null
  flashcardId: string
}
