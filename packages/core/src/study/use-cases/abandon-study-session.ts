import type { StudyRepository } from '../contracts'

export const abandonStudySession = (
  command: { sessionId: string; userId: string },
  repository: StudyRepository,
) => repository.abandonSession(command)
