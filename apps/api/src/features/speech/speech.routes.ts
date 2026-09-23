import {
  textToSpeechRequestSchema,
  textToSpeechResponseSchema,
} from '@twincam/core/contracts/speech'
import { serverEnv } from '@twincam/infra-env/server'
import { Elysia } from 'elysia'
import { errorEnvelopeSchema, mapValidationError } from '../../libs/http-errors'
import { createAuthGuard } from '../auth'

const elevenLabsUrl = (voiceId: string) =>
  `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_22050_32`

const unavailable = (message: string) => ({
  error: { code: 'speech_unavailable', message },
})

export const createSpeechRoutes = () =>
  new Elysia({ prefix: '/api/speech' })
    .use(createAuthGuard())
    .onError(mapValidationError)
    .post(
      '/synthesize',
      async ({ body, set }) => {
        if (!serverEnv.ELEVENLABS_API_KEY) {
          set.status = 503
          return unavailable('A síntese remota ainda não foi configurada.')
        }

        try {
          const response = await fetch(elevenLabsUrl(serverEnv.ELEVENLABS_VOICE_ID), {
            body: JSON.stringify({ model_id: 'eleven_flash_v2_5', text: body.text }),
            headers: {
              Accept: 'audio/mpeg',
              'Content-Type': 'application/json',
              'xi-api-key': serverEnv.ELEVENLABS_API_KEY,
            },
            method: 'POST',
            signal: AbortSignal.timeout(8_000),
          })

          if (!response.ok) {
            set.status = response.status === 401 || response.status === 403 ? 503 : 502
            return unavailable('Não foi possível gerar o áudio agora.')
          }

          const audioBase64 = Buffer.from(await response.arrayBuffer()).toString('base64')
          return { audioBase64, mimeType: 'audio/mpeg' as const }
        } catch (error) {
          if (error instanceof Error && error.name === 'TimeoutError') {
            set.status = 504
            return unavailable('A síntese de voz demorou demais. Tente novamente.')
          }
          set.status = 502
          return unavailable('O serviço de voz está temporariamente indisponível.')
        }
      },
      {
        body: textToSpeechRequestSchema,
        detail: { tags: ['Speech'] },
        response: {
          200: textToSpeechResponseSchema,
          400: errorEnvelopeSchema,
          401: errorEnvelopeSchema,
          403: errorEnvelopeSchema,
          502: errorEnvelopeSchema,
          503: errorEnvelopeSchema,
          504: errorEnvelopeSchema,
        },
      },
    )
