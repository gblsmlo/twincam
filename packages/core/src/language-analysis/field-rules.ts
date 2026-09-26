import type { CardAnalysis } from './schemas'

/** The two faces of a card; the English one is analyzed. */
export const cardSides = ['front', 'back'] as const

export const cardAnalysisStatuses = [
  'pending',
  'ready',
  'failed',
] as const satisfies readonly CardAnalysis['status'][]
