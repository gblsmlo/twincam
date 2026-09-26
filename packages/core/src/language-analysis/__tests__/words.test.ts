import { describe, expect, test } from 'bun:test'

import { MAX_ANALYZED_WORDS, contentForms, detectEnglishSide, isPhrase, wordTokens } from '../words'

describe('wordTokens', () => {
  test('lowercases and keeps contractions whole, with the typographic apostrophe normalized', () => {
    expect(wordTokens("She’s NOT running, isn't she?")).toEqual([
      "she's",
      'not',
      'running',
      "isn't",
      'she',
    ])
  })

  test('ignores digits and punctuation', () => {
    expect(wordTokens('1822.')).toEqual([])
  })
})

describe('contentForms', () => {
  test('drops function words and repeats, keeping the card order', () => {
    expect(contentForms('I bought a red car and a red bike')).toEqual([
      'bought',
      'red',
      'car',
      'bike',
    ])
  })

  test('keeps auxiliaries, which carry the tense', () => {
    expect(contentForms('She has been running every morning.')).toEqual([
      'has',
      'been',
      'running',
      'every',
      'morning',
    ])
  })

  test('caps a long text at the analyzed maximum', () => {
    const text = Array.from({ length: 30 }, (_, index) => `word${'x'.repeat(index)}`).join(' ')
    expect(contentForms(text)).toHaveLength(MAX_ANALYZED_WORDS)
  })
})

describe('isPhrase', () => {
  test('is true from two words on', () => {
    expect(isPhrase('running')).toBe(false)
    expect(isPhrase('the car')).toBe(true)
  })
})

describe('detectEnglishSide', () => {
  test.each([
    ['I bought a red car yesterday.', 'Eu comprei um carro vermelho ontem.', 'front'],
    ['Eu comprei um carro vermelho ontem.', 'I bought a red car yesterday.', 'back'],
    ['ação', 'action', 'back'],
    ['She has been running.', 'Ela tem corrido.', 'front'],
  ] as const)('%s / %s → %s', (front, back, side) => {
    expect(detectEnglishSide(front, back)).toBe(side)
  })

  test('leaves single words without markers to the analyzer', () => {
    expect(detectEnglishSide('running', 'correndo')).toBeNull()
  })
})
