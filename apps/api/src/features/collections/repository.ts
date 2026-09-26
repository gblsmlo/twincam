import type { CollectionsRepository } from '@twincam/core/collections'
import { withWorkspaceTransaction } from '@twincam/infra-database/workspace'

import { type CollectionsOperations, createCollectionsOperations } from './collections-persistence'

export const createDrizzleCollectionsRepository = (
  organizationId: string,
): CollectionsRepository => {
  const inWorkspace = <T>(use: (operations: CollectionsOperations) => Promise<T>): Promise<T> =>
    withWorkspaceTransaction(organizationId, (tx) =>
      use(createCollectionsOperations(tx, organizationId)),
    )

  return {
    archiveCollection: (collectionId) =>
      inWorkspace((operations) => operations.archiveCollection(collectionId)),
    archiveFlashcard: (input) => inWorkspace((operations) => operations.archiveFlashcard(input)),
    createCollection: (input) => inWorkspace((operations) => operations.createCollection(input)),
    createFlashcard: (input) => inWorkspace((operations) => operations.createFlashcard(input)),
    listCollections: (input) => inWorkspace((operations) => operations.listCollections(input)),
    listFlashcards: (input) => inWorkspace((operations) => operations.listFlashcards(input)),
    updateCollection: (input) => inWorkspace((operations) => operations.updateCollection(input)),
    updateFlashcard: (input) => inWorkspace((operations) => operations.updateFlashcard(input)),
  }
}
