import { z } from 'zod'

const cardSides = ['front', 'back'] as const
const partsOfSpeech = ['noun', 'verb', 'adjective', 'adverb', 'other'] as const

// No length limits here: the analyzer receives these schemas as JSON Schema,
// and length keywords are not honored by every structured-output provider.
// The persisted shape is bounded by the analyzer's token limit instead.
const text = z.string().trim().min(1)

const tenseSchema = z
  .object({
    /** The tense or form in English grammar terms, such as "Simple Past". */
    name: text,
    /** Why this form is used here, in Portuguese. */
    explanation: text,
  })
  .strict()

const grammarTipSchema = z
  .object({
    body: text,
    title: text,
  })
  .strict()

/**
 * What a word form is, independent of any sentence. Stored once per form in
 * the shared lexicon and reused by every card that contains it. Keys follow
 * the order the analyzer writes them in, identity first (see
 * `analyzerOutputSchema`).
 */
export const lexiconEntrySchema = z
  .object({
    /** The form as written on the card, lowercased. The lexicon key. */
    form: text,
    lemma: text,
    partOfSpeech: z.enum(partsOfSpeech),
    /** Dictionary meaning in Portuguese. */
    meaning: text,
    ipa: text,
    /** Pronunciation in Portuguese spelling, stressed syllable in capitals: "RÂ-nin". */
    soundsLike: text,
    /** The vowel sound explained for a Brazilian speaker, in Portuguese. */
    vowelSound: text,
    /** Conjugations or plural, such as "run · ran · run · running"; `null` when it has none. */
    forms: text.nullable(),
    /** The tense or form this word shows on its own, such as "Simple Past" for "bought". */
    inflection: tenseSchema.nullable(),
  })
  .strict()

/** What a word means inside one sentence, which the lexicon cannot know. */
const contextWordSchema = z
  .object({
    form: text,
    meaning: text,
    tense: tenseSchema.nullable(),
  })
  .strict()

/** The analysis only a whole sentence has. Absent for single-word cards. */
export const sentenceContextSchema = z
  .object({
    /** IPA of the whole English sentence. */
    ipa: text,
    words: z.array(contextWordSchema),
    grammarTip: grammarTipSchema.nullable(),
  })
  .strict()

/**
 * What the analyzer returns for one card. `words` describes only the forms it
 * was asked for; `context` is `null` when the English side is a single word.
 * The key order is the order the model writes in: the face first, since
 * everything after depends on it.
 */
export const analyzerOutputSchema = z
  .object({
    englishSide: z.enum([...cardSides, 'none']),
    words: z.array(lexiconEntrySchema),
    context: sentenceContextSchema.nullable(),
  })
  .strict()

export const wordAnalysisSchema = lexiconEntrySchema
  .omit({ inflection: true })
  .extend({
    /** The tense inside the card's sentence, or the word's own inflection. */
    tense: tenseSchema.nullable(),
  })
  .strict()

/**
 * The analysis shown on the back of a card. `pending` while the worker has not
 * produced it, `failed` after the retries ran out.
 */
export const cardAnalysisSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('pending') }).strict(),
  z.object({ status: z.literal('failed') }).strict(),
  z
    .object({
      /** The face holding the English text; `null` when neither face is English. */
      englishSide: z.enum(cardSides).nullable(),
      grammarTip: grammarTipSchema.nullable(),
      /** IPA of the English side as a whole. */
      ipa: z.string().nullable(),
      status: z.literal('ready'),
      words: z.array(wordAnalysisSchema),
    })
    .strict(),
])

export const flashcardAnalysisParamsSchema = z
  .object({
    collectionId: z.string().min(1),
    flashcardId: z.string().min(1),
  })
  .strict()

export const retryAnalysisResponseSchema = z.object({ queued: z.literal(true) }).strict()

export const languageAnalysisErrorCodes = {
  alreadyReady: 'analysis_already_ready',
  notFound: 'analysis_not_found',
} as const

export type AnalyzerOutput = z.infer<typeof analyzerOutputSchema>
export type CardAnalysis = z.infer<typeof cardAnalysisSchema>
export type CardSide = (typeof cardSides)[number]
export type LexiconEntry = z.infer<typeof lexiconEntrySchema>
export type SentenceContext = z.infer<typeof sentenceContextSchema>
export type WordAnalysis = z.infer<typeof wordAnalysisSchema>
