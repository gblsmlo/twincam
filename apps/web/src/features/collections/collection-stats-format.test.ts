import { describe, expect, test } from 'bun:test'

import { formatAccuracy, formatFlashcardCount, formatLastStudied } from './collection-stats-format'

const now = new Date('2026-09-25T10:00:00.000Z')

describe('formatFlashcardCount', () => {
  test('pluralizes by count', () => {
    expect(formatFlashcardCount(0)).toBe('0 cartões')
    expect(formatFlashcardCount(1)).toBe('1 cartão')
    expect(formatFlashcardCount(24)).toBe('24 cartões')
  })
})

describe('formatAccuracy', () => {
  test('rounds to a whole percentage', () => {
    expect(formatAccuracy(86.4)).toBe('86%')
  })

  test('an empty history has no accuracy', () => {
    expect(formatAccuracy(null)).toBe('Sem revisões')
  })
})

describe('formatLastStudied', () => {
  test('without a session the collection was never studied', () => {
    expect(formatLastStudied(null, now)).toBe('Nunca estudado')
  })

  test('counts UTC calendar days, not elapsed hours', () => {
    expect(formatLastStudied('2026-09-25T00:30:00.000Z', now)).toBe('hoje')
    expect(formatLastStudied('2026-09-24T23:30:00.000Z', now)).toBe('ontem')
    expect(formatLastStudied('2026-09-20T10:00:00.000Z', now)).toBe('há 5 dias')
  })

  test('a clock ahead of the server does not produce a future date', () => {
    expect(formatLastStudied('2026-09-26T08:00:00.000Z', now)).toBe('hoje')
  })
})
