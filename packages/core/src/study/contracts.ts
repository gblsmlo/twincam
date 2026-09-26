import type { DomainError } from '../errors'
import type { Result } from '../result'
import type {
  AnswerStudyCardRequest,
  StartStudySessionRequest,
  StudyProgress,
  StudySession,
} from './schemas'

export type StudyRepository = {
  startSession(input: StartStudySessionInput): Promise<Result<StudySession, DomainError>>
  getSession(input: {
    sessionId: string
    userId: string
  }): Promise<Result<StudySession, DomainError<'not_found'>>>
  answerCard(input: AnswerStudyCardInput): Promise<Result<StudySession, DomainError>>
  abandonSession(input: {
    sessionId: string
    userId: string
  }): Promise<Result<StudySession, DomainError>>
  getProgress(input: { userId: string }): Promise<Result<StudyProgress, DomainError>>
}

export type StartStudySessionInput = StartStudySessionRequest & {
  sessionId: string
  userId: string
}

export type AnswerStudyCardInput = AnswerStudyCardRequest & {
  sessionId: string
  userId: string
}
