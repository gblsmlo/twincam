import { api } from '@libs/api-client'

export const getStudyProgress = async () => {
  const { data, error } = await api.study.sessions.progress.get()
  if (error) throw new Error('Não foi possível carregar seu progresso.')
  return data.progress
}
