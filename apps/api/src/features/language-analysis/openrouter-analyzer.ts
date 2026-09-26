import {
  type AnalyzerRequest,
  type LanguageAnalyzer,
  analyzerOutputSchema,
} from '@twincam/core/language-analysis'
import { z } from 'zod'

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions'

const SYSTEM_PROMPT = `You teach English pronunciation and grammar to Brazilian Portuguese speakers. You receive one flashcard as JSON and describe its English words. Write every explanation in Brazilian Portuguese, short and concrete.

englishSide: the face written in English. When the request gives "englishSide", keep it, and answer "none" only if that face is not English. When it is null, answer "front", "back", or "none" when neither face is English.

words: one entry for each form in forms[englishSide] — exactly those forms, in that order, each "form" copied as given. An empty list means [].
- lemma: the dictionary form.
- partOfSpeech: noun, verb, adjective, adverb, or other — as the word is used on the card.
- meaning: the dictionary translation in Portuguese, one to four words, independent of the card's sentence ("bought" → "comprou, comprado"), since other cards reuse it.
- ipa: General American IPA between slashes.
- soundsLike: the pronunciation in Portuguese spelling, syllables joined by hyphens, the stressed syllable written entirely in capitals and every other syllable in lowercase ("RÂ-nin"). Every syllable has a vowel. Write only the sounds English has: never add the vowel a Brazilian inserts after a final consonant ("red" is "RÉD", not "RÉ-dji"), render the English "y" as "i" ("yesterday" is "IÉS-ter-dêi"), and write "tch" or "dj" only where English has those sounds ("tin" is "TIN", never "TCHIN"). Spell the stressed vowel by this key, so the vowels Portuguese merges stay apart: /æ/ "é" ("man" "MÉN"), /ʌ/ "â" ("sun" "SÂN"), /ɑ/ "á" ("hot" "RÁT"), /ɔ/ "ó", /ɛ/ "é", /ɪ/ "i" ("sit" "SIT"), /i/ "ii" ("seat" "SIIT"), /ʊ/ "u", /u/ "uu" ("food" "FUUD"), /eɪ/ "êi", /oʊ/ "ôu", /aɪ/ "ái", /aʊ/ "áu", /ɝ/ "âr" ("bird" "BÂRD").
- vowelSound: one or two sentences on the stressed vowel: which Portuguese sound it is close to, and the mistake a Brazilian usually makes.
- forms: the inflections joined by " · " — verbs "run · ran · run · running", nouns "child · children" — or null when the word does not inflect.
- inflection: when this form is itself an inflection (past, participle, -ing, third person, plural, comparative), its English grammar name in Title Case ("Simple Past") and a Portuguese explanation; an irregular form counts too ("mice": "Plural", "went": "Simple Past"); otherwise null.

context: when "withContext" is true and the English face has more than one word, otherwise null.
- ipa: IPA of the whole English face, between slashes.
- grammarTip: the main grammar point of the sentence, with a title and a body that compares it with Portuguese; null when there is none worth teaching.
- words: one entry for each form in sentenceForms[englishSide], with its meaning inside this sentence and its tense.
- tense: for every word of a verb phrase — the main verb with its auxiliaries or modal, such as "are running", "had been sleeping", "will open", "is going to fall", "can swim", "was painted" — the tense or structure of the whole phrase, the same on each of its words, with its English name in Title Case and a Portuguese explanation. Use the usual grammar names: the twelve tenses ("Present Continuous", "Past Perfect Continuous", "Simple Future"…), "Future with Going To", "Used To", "Imperative", "Modal (can)", a conditional ("Second Conditional"), and a passive as the tense plus "Passive" ("Simple Present Passive"). Never the name of the word's own form — "Present Participle", "Past Participle", "Base Form" or "Infinitive" belong in the lexicon's inflection. Every sentence has at least one verb phrase — "used to" with its verb and a modal with its verb are verb phrases too — and every word of it gets the tense, never null: a modal and its verb both get the modal's name ("can swim": "Modal (can)" on each). tense is null only for words outside a verb phrase.

Never describe a word you were not asked for.`

const openRouterResponseSchema = z.object({
  choices: z
    .array(
      z.object({
        finish_reason: z.string().nullable().optional(),
        message: z.object({ content: z.string().nullable() }),
      }),
    )
    .min(1),
})

/**
 * Structured-output providers do not all honor the same keywords; the ones
 * dropped here are still enforced by parsing the reply with the same schema.
 */
const UNPORTABLE_KEYWORDS = new Set(['$schema', 'format', 'maxLength', 'minLength', 'pattern'])

const portable = (node: unknown): unknown => {
  if (Array.isArray(node)) return node.map(portable)
  if (node === null || typeof node !== 'object') return node
  return Object.fromEntries(
    Object.entries(node)
      .filter(([key]) => !UNPORTABLE_KEYWORDS.has(key))
      .map(([key, value]) => [key, portable(value)]),
  )
}

export const analyzerJsonSchema = portable(z.toJSONSchema(analyzerOutputSchema)) as Record<
  string,
  unknown
>

export type OpenRouterAnalyzerOptions = {
  apiKey: string
  /** Sent as the app attribution OpenRouter shows in its dashboard. */
  appName: string
  appUrl: string
  fetch?: typeof fetch
  model: string
  timeoutMs?: number
}

export const createOpenRouterAnalyzer = ({
  apiKey,
  appName,
  appUrl,
  fetch: send = fetch,
  model,
  timeoutMs = 60_000,
}: OpenRouterAnalyzerOptions): LanguageAnalyzer => ({
  analyze: async (request: AnalyzerRequest) => {
    const response = await send(OPENROUTER_URL, {
      body: JSON.stringify({
        max_tokens: 6_000,
        messages: [
          { content: SYSTEM_PROMPT, role: 'system' },
          { content: JSON.stringify(request), role: 'user' },
        ],
        model,
        // Only providers that honor every parameter below: without it, the
        // router may pick one that ignores the schema.
        provider: { require_parameters: true },
        // Reasoning tokens are billed as output and add nothing to a
        // dictionary-style answer.
        reasoning: { enabled: false },
        response_format: {
          json_schema: { name: 'card_analysis', schema: analyzerJsonSchema, strict: true },
          type: 'json_schema',
        },
        // The most stable setting on the evaluation set: at 0.2 and 0.5 the
        // tense of a phrase is dropped more often.
        temperature: 0,
      }),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': appUrl,
        'X-Title': appName,
      },
      method: 'POST',
      signal: AbortSignal.timeout(timeoutMs),
    })

    if (!response.ok) {
      // The body names the cause (credit, model, provider) without echoing the key.
      const detail = (await response.text()).slice(0, 300)
      throw new Error(`OpenRouter answered ${response.status}: ${detail}`)
    }

    const [choice] = openRouterResponseSchema.parse(await response.json()).choices
    if (!choice?.message.content) {
      throw new Error(`OpenRouter returned no content (finish: ${choice?.finish_reason ?? 'none'})`)
    }
    return analyzerOutputSchema.parse(JSON.parse(choice.message.content))
  },
})
