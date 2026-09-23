import { edenStatus } from '@libs/api-client'
import { errorEnvelopeSchema } from '@twincam/core/contracts/http'

export class CollectionsRequestError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number,
  ) {
    super(message)
    this.name = 'CollectionsRequestError'
  }
}

export const toCollectionsRequestError = (error: { status: unknown; value: unknown }) => {
  const envelope = errorEnvelopeSchema.safeParse(error.value)
  const status = edenStatus(error)
  return envelope.success
    ? new CollectionsRequestError(envelope.data.error.message, envelope.data.error.code, status)
    : new CollectionsRequestError(
        'Não foi possível falar com o servidor. Tente novamente.',
        'unknown_error',
        status,
      )
}
