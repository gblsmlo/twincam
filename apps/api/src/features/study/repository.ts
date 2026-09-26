import type { StudyRepository } from '@twincam/core/study'
import { withWorkspaceTransaction } from '@twincam/infra-database/workspace'

import { createStudyOperations } from './study-persistence'

export const createDrizzleStudyRepository = (organizationId: string): StudyRepository => {
  const inWorkspace = <T>(use: (repository: StudyRepository) => Promise<T>) =>
    withWorkspaceTransaction(organizationId, (tx) => use(createStudyOperations(tx, organizationId)))

  return {
    startSession: (input) => inWorkspace((operations) => operations.startSession(input)),
    getSession: (input) => inWorkspace((operations) => operations.getSession(input)),
    answerCard: (input) => inWorkspace((operations) => operations.answerCard(input)),
    abandonSession: (input) => inWorkspace((operations) => operations.abandonSession(input)),
    getProgress: (input) => inWorkspace((operations) => operations.getProgress(input)),
  }
}
