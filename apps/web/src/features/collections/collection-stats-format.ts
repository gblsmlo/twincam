const DAY_MS = 24 * 60 * 60 * 1000

const relativeDays = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' })

export function formatFlashcardCount(count: number): string {
  return `${count} ${count === 1 ? 'cartão' : 'cartões'}`
}

export function formatAccuracy(accuracy: number | null): string {
  return accuracy === null ? 'Sem revisões' : `${Math.round(accuracy)}%`
}

/** Days are counted in UTC, the same calendar Decision 024 uses for activity. */
export function formatLastStudied(lastStudiedAt: string | null, now: Date): string {
  if (!lastStudiedAt) return 'Nunca estudado'

  const studied = new Date(lastStudiedAt)
  const days = Math.round(
    (Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) -
      Date.UTC(studied.getUTCFullYear(), studied.getUTCMonth(), studied.getUTCDate())) /
      DAY_MS,
  )

  return relativeDays.format(-Math.max(days, 0), 'day')
}
