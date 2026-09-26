import type { CompletedAnalysis } from './contracts'
import type { CardAnalysis, LexiconEntry } from './schemas'

/**
 * Joins a card's stored result with the lexicon. The sentence decides the
 * meaning and the tense; the lexicon supplies everything that belongs to the
 * word. A form the lexicon lacks is left out rather than shown half-empty.
 */
export const composeCardAnalysis = (
  analysis: CompletedAnalysis,
  lexicon: ReadonlyMap<string, LexiconEntry>,
): Extract<CardAnalysis, { status: 'ready' }> => {
  const contextByForm = new Map(analysis.context?.words.map((word) => [word.form, word]))

  const words = analysis.forms.flatMap((form) => {
    const entry = lexicon.get(form)
    if (!entry) return []
    const { inflection, ...word } = entry
    const context = contextByForm.get(form)
    return [
      {
        ...word,
        meaning: context?.meaning ?? word.meaning,
        tense: context ? context.tense : inflection,
      },
    ]
  })

  return {
    englishSide: analysis.englishSide,
    grammarTip: analysis.context?.grammarTip ?? null,
    ipa: analysis.context?.ipa ?? (words.length === 1 ? (words[0]?.ipa ?? null) : null),
    status: 'ready',
    words,
  }
}
