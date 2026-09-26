import type { AnalysisJob, AnalysisStore, LanguageAnalyzer } from '../contracts'
import type { CardSide } from '../schemas'
import { contentForms, detectEnglishSide, isPhrase } from '../words'

export type ProcessAnalysisJobDependencies = {
  analyzer: LanguageAnalyzer
  store: AnalysisStore
}

export type ProcessAnalysisJobOutcome =
  /** Nothing to do: the card changed, left, or was already analyzed. */
  | { status: 'skipped' }
  /** Edited while the analyzer ran; the newer job owns the result. */
  | { status: 'stale' }
  | { status: 'completed'; analyzerCalled: boolean; generatedForms: number }

const emptySides = (): Record<CardSide, string[]> => ({ back: [], front: [] })

/**
 * The face whose words the lexicon already knows, when the other face has
 * none it knows: "running" against "correndo" once "running" was analyzed.
 * The lexicon only holds English, so that face is the English one.
 */
const sideKnownToLexicon = (
  forms: Record<CardSide, string[]>,
  known: ReadonlySet<string>,
): CardSide | null => {
  const allKnown = (side: CardSide) =>
    forms[side].length > 0 && forms[side].every((form) => known.has(form))
  const noneKnown = (side: CardSide) => forms[side].every((form) => !known.has(form))
  if (allKnown('front') && noneKnown('back')) return 'front'
  if (allKnown('back') && noneKnown('front')) return 'back'
  return null
}

/**
 * Analyzes one card, calling the analyzer only for what the database does not
 * have: word forms missing from the shared lexicon, and the sentence context
 * of a phrase. A single-word card whose word is known costs no call.
 */
export const processAnalysisJob = async (
  job: AnalysisJob,
  { analyzer, store }: ProcessAnalysisJobDependencies,
): Promise<ProcessAnalysisJobOutcome> => {
  const card = await store.loadPendingCard(job)
  if (!card) return { status: 'skipped' }

  const formsBySide: Record<CardSide, string[]> = {
    back: contentForms(card.back),
    front: contentForms(card.front),
  }
  const detectedSide = detectEnglishSide(card.front, card.back)
  const candidates = detectedSide
    ? { ...emptySides(), [detectedSide]: formsBySide[detectedSide] }
    : formsBySide

  const known = await store.findLexiconEntries([
    ...new Set([...candidates.front, ...candidates.back]),
  ])
  const knownForms = new Set(known.map((entry) => entry.form))
  const englishHint = detectedSide ?? sideKnownToLexicon(candidates, knownForms)
  const missing: Record<CardSide, string[]> = { ...emptySides() }
  for (const side of englishHint ? [englishHint] : (['front', 'back'] as const)) {
    missing[side] = candidates[side].filter((form) => !knownForms.has(form))
  }

  if (englishHint && missing[englishHint].length === 0 && !isPhrase(card[englishHint])) {
    const saved = await store.completeAnalysis(job, card, {
      context: null,
      englishSide: englishHint,
      forms: formsBySide[englishHint],
    })
    return saved
      ? { analyzerCalled: false, generatedForms: 0, status: 'completed' }
      : { status: 'stale' }
  }

  const output = await analyzer.analyze({
    back: card.back,
    englishSide: englishHint,
    forms: missing,
    front: card.front,
    sentenceForms: englishHint
      ? { ...emptySides(), [englishHint]: candidates[englishHint] }
      : candidates,
    withContext: englishHint
      ? isPhrase(card[englishHint])
      : isPhrase(card.front) || isPhrase(card.back),
  })

  const englishSide = output.englishSide === 'none' ? null : (englishHint ?? output.englishSide)

  // The analyzer describes the forms it was given, and nothing else.
  const requested = new Set(englishSide ? missing[englishSide] : [])
  const entries = output.words
    .map((entry) => ({ ...entry, form: entry.form.toLowerCase() }))
    .filter((entry) => requested.delete(entry.form))
  await store.saveLexiconEntries(entries)

  const context =
    englishSide && isPhrase(card[englishSide]) && output.context
      ? {
          ...output.context,
          words: output.context.words
            .map((word) => ({ ...word, form: word.form.toLowerCase() }))
            .filter((word) => formsBySide[englishSide].includes(word.form)),
        }
      : null

  const saved = await store.completeAnalysis(job, card, {
    context,
    englishSide,
    forms: englishSide ? formsBySide[englishSide] : [],
  })
  return saved
    ? { analyzerCalled: true, generatedForms: entries.length, status: 'completed' }
    : { status: 'stale' }
}
