import { describe, expect, test } from 'bun:test'

import { composeCardAnalysis } from '../compose-card-analysis'
import type { LexiconEntry } from '../schemas'

const bought: LexiconEntry = {
  form: 'bought',
  forms: 'buy · bought · bought',
  inflection: { explanation: 'Passado de "buy".', name: 'Simple Past' },
  ipa: '/bɔːt/',
  lemma: 'buy',
  meaning: 'comprou',
  partOfSpeech: 'verb',
  soundsLike: 'BÓT',
  vowelSound: 'Um "ó" longo.',
}

const lexicon = new Map([['bought', bought]])

describe('composeCardAnalysis', () => {
  test('a single word shows its own inflection and IPA', () => {
    const analysis = composeCardAnalysis(
      { context: null, englishSide: 'front', forms: ['bought'] },
      lexicon,
    )

    expect(analysis.ipa).toBe('/bɔːt/')
    expect(analysis.words[0]).toMatchObject({ meaning: 'comprou', tense: bought.inflection })
    expect(analysis.words[0]).not.toHaveProperty('inflection')
  })

  test('the sentence overrides meaning and tense, and leaves out forms the lexicon lacks', () => {
    const tense = { explanation: 'Ação terminada ontem.', name: 'Simple Past' }
    const analysis = composeCardAnalysis(
      {
        context: {
          grammarTip: { body: 'Adjetivo antes do substantivo.', title: 'Ordem' },
          ipa: '/aɪ bɔːt ə kɑːr/',
          words: [{ form: 'bought', meaning: 'comprei', tense }],
        },
        englishSide: 'back',
        forms: ['bought', 'car'],
      },
      lexicon,
    )

    expect(analysis).toMatchObject({
      grammarTip: { title: 'Ordem' },
      ipa: '/aɪ bɔːt ə kɑːr/',
      status: 'ready',
    })
    expect(analysis.words).toHaveLength(1)
    expect(analysis.words[0]).toMatchObject({ meaning: 'comprei', tense })
  })
})
