import type { CardSide } from './schemas'

/** A card longer than this is a text, not a phrase; only its first words are analyzed. */
export const MAX_ANALYZED_WORDS = 12

const MAX_FORM_LENGTH = 40

// Articles, pronouns, prepositions and conjunctions: closed classes a learner
// meets in every sentence, which would crowd the analysis out. Auxiliaries and
// modals stay, because they carry the tense (Decision 027).
const englishFunctionWords = new Set([
  'a',
  'about',
  'an',
  'and',
  'as',
  'at',
  'but',
  'by',
  'for',
  'from',
  'he',
  'her',
  'hers',
  'him',
  'his',
  'i',
  'if',
  'in',
  'into',
  'it',
  'its',
  'me',
  'mine',
  'my',
  'nor',
  'of',
  'on',
  'onto',
  'or',
  'our',
  'ours',
  'she',
  'so',
  'than',
  'that',
  'the',
  'their',
  'theirs',
  'them',
  'these',
  'they',
  'this',
  'those',
  'to',
  'us',
  'we',
  'with',
  'you',
  'your',
  'yours',
])

// Words that only one of the two languages uses, to tell the faces apart.
// Spellings both languages share ("a", "as", "no", "do", "me") are left out.
const englishMarkers = new Set([
  ...[...englishFunctionWords].filter((word) => !['a', 'as', 'me', 'so'].includes(word)),
  'are',
  'did',
  'does',
  'is',
  'was',
  'were',
  'will',
  'would',
  'have',
  'has',
  'had',
  "don't",
  "i'm",
  "it's",
  'not',
])

const portugueseMarkers = new Set([
  'ao',
  'aos',
  'com',
  'da',
  'das',
  'dos',
  'e',
  'ela',
  'elas',
  'ele',
  'eles',
  'em',
  'era',
  'essa',
  'esse',
  'esta',
  'este',
  'eu',
  'foi',
  'meu',
  'minha',
  'na',
  'nas',
  'nos',
  'não',
  'nós',
  'o',
  'os',
  'para',
  'pela',
  'pelo',
  'por',
  'que',
  'seu',
  'sua',
  'um',
  'uma',
  'você',
  'à',
  'é',
  'está',
  'são',
])

const portugueseLetters = /[ãõçáéíóúâêôàü]/iu

const wordPattern = /\p{L}+(?:['’]\p{L}+)*/gu

/** Every word on the card, lowercased, in order, with typographic apostrophes normalized. */
export const wordTokens = (text: string): string[] =>
  (text.match(wordPattern) ?? []).map((token) => token.toLowerCase().replaceAll('’', "'"))

/**
 * The forms the analysis describes: the card's own words, without function
 * words or repeats, in order. The analyzer never chooses them.
 */
export const contentForms = (text: string): string[] =>
  [
    ...new Set(
      wordTokens(text).filter(
        (token) => token.length <= MAX_FORM_LENGTH && !englishFunctionWords.has(token),
      ),
    ),
  ].slice(0, MAX_ANALYZED_WORDS)

/** A face with more than one word needs the sentence context: tense and grammar in use. */
export const isPhrase = (text: string): boolean => wordTokens(text).length > 1

const englishScore = (text: string): number => {
  const tokens = wordTokens(text)
  const english = tokens.filter((token) => englishMarkers.has(token)).length
  const portuguese = tokens.filter((token) => portugueseMarkers.has(token)).length
  return english - portuguese - (portugueseLetters.test(text) ? 2 : 0)
}

/**
 * Which face is English, when the words alone tell. `null` when they do not —
 * "running" against "correndo" — and the analyzer decides.
 */
export const detectEnglishSide = (front: string, back: string): CardSide | null => {
  const difference = englishScore(front) - englishScore(back)
  if (difference > 0) return 'front'
  if (difference < 0) return 'back'
  return null
}
