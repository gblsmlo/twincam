import type { StudyRepository } from '../contracts'

export const getStudyProgress = (command: { userId: string }, repository: StudyRepository) =>
  repository.getProgress(command)
