import type { DomainError } from '../../errors'
import type { Result } from '../../result'
import type { StudyRepository } from '../contracts'
import type { AnswerStudyCardRequest, StudySession } from '../schemas'

export const answerStudyCard = (
  command: AnswerStudyCardRequest & { sessionId: string; userId: string },
  repository: StudyRepository,
): Promise<Result<StudySession, DomainError>> => repository.answerCard(command)
