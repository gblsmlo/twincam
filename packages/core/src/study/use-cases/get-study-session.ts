import type { StudyRepository } from '../contracts'

export const getStudySession = (
  command: { sessionId: string; userId: string },
  repository: StudyRepository,
) => repository.getSession(command)
