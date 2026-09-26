import { api, edenCreated, edenStatus } from '@libs/api-client'

import { StudyRequestError } from './study-sessions'

export const retryAnalysisRequest = async ({
  collectionId,
  flashcardId,
}: {
  collectionId: string
  flashcardId: string
}): Promise<void> => {
  const { error } = edenCreated<unknown>(
    await api.collections({ collectionId }).flashcards({ flashcardId }).analysis.retry.post(),
  )
  // A 409 means the analysis is ready already: refreshing the session shows it.
  if (error && edenStatus(error) !== 409) {
    throw new StudyRequestError(
      'Não foi possível pedir a análise de novo.',
      'retry_failed',
      edenStatus(error),
    )
  }
}
