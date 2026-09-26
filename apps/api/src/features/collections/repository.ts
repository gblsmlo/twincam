import type { CollectionsRepository } from '@twincam/core/collections'
import { isOk } from '@twincam/core/result'
import type { WorkspaceTx } from '@twincam/infra-database/client'
import { withWorkspaceTransaction } from '@twincam/infra-database/workspace'

import {
  type AnalysisOperations,
  createAnalysisOperations,
} from '../language-analysis/analysis-persistence'
import { type CollectionsOperations, createCollectionsOperations } from './collections-persistence'

type Operations = { analysis: AnalysisOperations; collections: CollectionsOperations }

/**
 * A card write and its analysis job share one transaction (outbox): a card
 * never exists without the job that analyzes it, and a failed write leaves no
 * job behind.
 */
export const createDrizzleCollectionsRepository = (
  organizationId: string,
): CollectionsRepository => {
  const operationsFor = (tx: WorkspaceTx): Operations => ({
    analysis: createAnalysisOperations(tx, organizationId),
    collections: createCollectionsOperations(tx, organizationId),
  })
  const inWorkspace = <T>(use: (operations: Operations) => Promise<T>): Promise<T> =>
    withWorkspaceTransaction(organizationId, (tx) => use(operationsFor(tx)))

  return {
    archiveCollection: (collectionId) =>
      inWorkspace(({ collections }) => collections.archiveCollection(collectionId)),
    archiveFlashcard: (input) =>
      inWorkspace(({ collections }) => collections.archiveFlashcard(input)),
    createCollection: (input) =>
      inWorkspace(({ collections }) => collections.createCollection(input)),
    createFlashcard: (input) =>
      inWorkspace(async ({ analysis, collections }) => {
        const result = await collections.createFlashcard(input)
        if (isOk(result)) await analysis.enqueueFlashcards([result.value.id])
        return result
      }),
    listCollections: (input) =>
      inWorkspace(({ collections }) => collections.listCollections(input)),
    listFlashcards: (input) => inWorkspace(({ collections }) => collections.listFlashcards(input)),
    updateCollection: (input) =>
      inWorkspace(async ({ analysis, collections }) => {
        const result = await collections.updateCollection(input)
        // Giving a collection a language analyzes the cards it already has.
        if (isOk(result) && input.language) {
          await analysis.enqueueCollection(result.value.id)
        }
        return result
      }),
    updateFlashcard: (input) =>
      inWorkspace(async ({ analysis, collections }) => {
        const result = await collections.updateFlashcard(input)
        if (isOk(result)) await analysis.enqueueFlashcards([result.value.id])
        return result
      }),
  }
}
