import { api } from '@libs/api-client'
import { studyProgressResponseSchema } from '@twincam/core/study'

export const getStudyProgress = async () => {
  const { data, error } = await api.study.sessions.progress.get()
  if (error) throw new Error('Não foi possível carregar seu progresso.')

  const parsed = studyProgressResponseSchema.safeParse(data)
  if (!parsed.success) throw new Error('A resposta de progresso não pôde ser lida.')
  return parsed.data.progress
}
