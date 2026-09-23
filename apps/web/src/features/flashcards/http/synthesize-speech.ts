import { api, edenStatus } from '@libs/api-client'

export class SpeechRequestError extends Error {
  constructor(readonly status: number) {
    super('Speech request failed')
    this.name = 'SpeechRequestError'
  }
}

export const synthesizeSpeech = async (text: string) => {
  const { data, error } = await api.speech.synthesize.post({ text })

  if (error) throw new SpeechRequestError(edenStatus(error))
  return data
}
