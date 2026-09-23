import { z } from 'zod'

export const textToSpeechRequestSchema = z.object({
  text: z.string().trim().min(1).max(500),
})

export const textToSpeechResponseSchema = z.object({
  audioBase64: z.string().min(1),
  mimeType: z.literal('audio/mpeg'),
})

export type TextToSpeechRequest = z.infer<typeof textToSpeechRequestSchema>
export type TextToSpeechResponse = z.infer<typeof textToSpeechResponseSchema>
