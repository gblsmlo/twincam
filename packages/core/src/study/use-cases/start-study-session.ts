import type { DomainError } from '../../errors'
import type { Result } from '../../result'
import type { StudyRepository } from '../contracts'
import type { StartStudySessionRequest, StudySession } from '../schemas'

export const startStudySession = async (
  command: StartStudySessionRequest & { userId: string },
  dependencies: { generateId: () => string; repository: StudyRepository },
): Promise<Result<StudySession, DomainError>> =>
  dependencies.repository.startSession({
    ...command,
    sessionId: dependencies.generateId(),
  })
