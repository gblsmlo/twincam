import type { DomainError } from '../errors'
import type { Result } from '../result'
import type { AnalyzerOutput, CardSide, LexiconEntry, SentenceContext } from './schemas'

/** A queued analysis. The organization comes from the job, which the card's transaction wrote. */
export type AnalysisJob = {
  flashcardId: string
  organizationId: string
}

export type AnalysisCard = {
  back: string
  front: string
}

/** The stored result for one card; the words themselves live in the lexicon. */
export type CompletedAnalysis = {
  context: SentenceContext | null
  englishSide: CardSide | null
  /** The English side's content forms, in card order. */
  forms: string[]
}

export type AnalyzerRequest = {
  back: string
  /** The English face when the words already tell it; `null` asks the analyzer to decide. */
  englishSide: CardSide | null
  /** Forms still missing from the lexicon, per face. Only the English face's are described. */
  forms: Record<CardSide, string[]>
  front: string
  /** Every content form per face, for the meaning and tense each has in the sentence. */
  sentenceForms: Record<CardSide, string[]>
  /** Whether a face is a phrase, so the sentence context applies. */
  withContext: boolean
}

/**
 * The model that writes the analysis. It throws on transport or format
 * failure; the worker owns the retry.
 */
export type LanguageAnalyzer = {
  analyze(request: AnalyzerRequest): Promise<AnalyzerOutput>
}

export type AnalysisStore = {
  /**
   * The card, when its analysis is still pending for its current content.
   * `null` when there is nothing left to do: archived, edited since, already
   * done, or its collection no longer has a language.
   */
  loadPendingCard(job: AnalysisJob): Promise<AnalysisCard | null>
  findLexiconEntries(forms: string[]): Promise<LexiconEntry[]>
  /** Keeps the first entry written for a form; a concurrent duplicate is dropped. */
  saveLexiconEntries(entries: LexiconEntry[]): Promise<void>
  /**
   * Stores the result only if the card still has the content it was analyzed
   * from. `false` when it was edited meanwhile, whose own job takes over.
   */
  completeAnalysis(
    job: AnalysisJob,
    card: AnalysisCard,
    analysis: CompletedAnalysis,
  ): Promise<boolean>
}

/** What a workspace member can ask of the queue. */
export type AnalysisRequestsRepository = {
  retryAnalysis(input: {
    collectionId: string
    flashcardId: string
  }): Promise<Result<void, DomainError<'conflict' | 'not_found'>>>
}
