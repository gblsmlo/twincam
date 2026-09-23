import { api, edenCreated, edenStatus } from '@libs/api-client'
import { errorEnvelopeSchema } from '@twincam/core/contracts/http'
import {
  type AnswerStudyCardRequest,
  type StartStudySessionRequest,
  type StudySession,
  studySessionResponseSchema,
} from '@twincam/core/study'

export class StudyRequestError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number,
  ) {
    super(message)
    this.name = 'StudyRequestError'
  }
}

const parseSession = (value: unknown): StudySession => {
  const parsed = studySessionResponseSchema.safeParse(value)
  if (!parsed.success) {
    throw new StudyRequestError('A resposta da sessão não pôde ser lida.', 'invalid_response', 500)
  }
  return parsed.data.session
}

const requestFailure = (error: { status: unknown; value: unknown }) => {
  const parsed = errorEnvelopeSchema.safeParse(error.value)
  return parsed.success
    ? new StudyRequestError(parsed.data.error.message, parsed.data.error.code, edenStatus(error))
    : new StudyRequestError(
        'Não foi possível falar com o servidor.',
        'unknown_error',
        edenStatus(error),
      )
}

export const startStudySessionRequest = async (
  payload: StartStudySessionRequest,
): Promise<StudySession> => {
  const result = await api.study.sessions.post(payload)
  const { data, error } = edenCreated<unknown>(result)
  if (error) throw requestFailure(error)
  return parseSession(data)
}

export const getStudySessionRequest = async (sessionId: string): Promise<StudySession> => {
  const { data, error } = await api.study.sessions({ sessionId }).get()
  if (error) throw requestFailure(error)
  return parseSession(data)
}

export const answerStudyCardRequest = async (
  sessionId: string,
  payload: AnswerStudyCardRequest,
): Promise<StudySession> => {
  const { data, error } = await api.study.sessions({ sessionId }).answers.post(payload)
  if (error) throw requestFailure(error)
  return parseSession(data)
}

export const abandonStudySessionRequest = async (sessionId: string): Promise<StudySession> => {
  const { data, error } = await api.study.sessions({ sessionId }).abandon.post()
  if (error) throw requestFailure(error)
  return parseSession(data)
}
