import { queryOptions } from '@tanstack/react-query'

import { getStudyProgress } from './http/study-progress'

export const studyProgressQueryOptions = (organizationId: string) =>
  queryOptions({
    queryFn: getStudyProgress,
    queryKey: ['study', 'progress', organizationId] as const,
  })
