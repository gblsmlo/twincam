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
    createCollection: (input) => inWorkspace((operations) => operations.createCollection(input)),
    createFlashcard: (input) => inWorkspace((operations) => operations.createFlashcard(input)),
    listCollections: (filter) => inWorkspace((operations) => operations.listCollections(filter)),
    listFlashcards: (input) => inWorkspace((operations) => operations.listFlashcards(input)),
  }
}
