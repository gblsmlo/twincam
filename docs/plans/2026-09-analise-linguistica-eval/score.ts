/**
 * Scores the answers in `results/` against the reference set and prints the
 * table the plan's gate reads (§2).
 *
 *   bun docs/plans/2026-09-analise-linguistica-eval/score.ts
 */
import { readdir } from 'node:fs/promises'
import path from 'node:path'

import { type PhraseItem, type WordItem, evalItems } from './items'
import { type ItemRun, resultsDir } from './run'

const print = (text: string) => process.stdout.write(`${text}\n`)

/**
 * Brings two transcriptions of the same General American pronunciation to one
 * spelling: stress, length, syllable breaks and the usual notation variants
 * (ɹ/r, ɚ/ər, eɪ/e) are not what the evaluation measures; the segments are.
 */
export const normalizeIpa = (ipa: string): string =>
  ipa
    .normalize('NFC')
    .replace(/[/[\]\s.ˈˌ'ːˑ‿]|\u0361|\u035c/g, '')
    .replace(/([nlm])̩/g, 'ə$1')
    .replace(/ɹ/g, 'r')
    .replace(/ɡ/g, 'g')
    .replace(/ɾ/g, 't')
    .replace(/ʧ/g, 'tʃ')
    .replace(/ʤ/g, 'dʒ')
    .replace(/ɫ/g, 'l')
    .replace(/[ɚɝ]/g, 'ər')
    .replace(/ɜr?/g, 'ər')
    .replace(/ɒ/g, 'ɑ')
    .replace(/ᵻ/g, 'ɪ')
    .replace(/ei/g, 'eɪ')
    .replace(/ai/g, 'aɪ')
    .replace(/au/g, 'aʊ')
    .replace(/ou/g, 'oʊ')
    .replace(/e(?!ɪ)/g, 'ɛ')
    .replace(/o(?!ʊ)/g, 'oʊ')
    .replace(/([ɪɛ])ər/g, '$1r')

type Check = boolean | null

export type ItemScore = {
  id: string
  kind: 'phrase' | 'word'
  /** The call returned an answer the contract accepts, for every form asked. */
  valid: boolean
  englishSide: Check
  ipa: Check
  partOfSpeech: Check
  inflection: Check
  tense: Check
  detail: string[]
}

const scoreWord = (item: WordItem, run: ItemRun, score: ItemScore) => {
  const entry = run.entries.find((candidate) => candidate.form === item.front.toLowerCase())
  if (!entry) return
  const accepted = new Set(item.ipa.map(normalizeIpa))
  score.ipa = accepted.has(normalizeIpa(entry.ipa))
  if (!score.ipa) score.detail.push(`ipa ${entry.ipa}`)
  score.partOfSpeech = item.partOfSpeech.includes(entry.partOfSpeech)
  if (!score.partOfSpeech) score.detail.push(`pos ${entry.partOfSpeech}`)
  if (item.inflection !== 'any') {
    const name = entry.inflection?.name ?? null
    score.inflection =
      item.inflection === null
        ? name === null
        : name !== null && item.inflection.some((pattern) => pattern.test(name))
    if (!score.inflection) score.detail.push(`inflection ${name}`)
  }
}

const scorePhrase = (item: PhraseItem, run: ItemRun, score: ItemScore) => {
  const word = run.analysis?.context?.words.find((candidate) => candidate.form === item.target)
  const name = word?.tense?.name ?? null
  score.tense = name !== null && item.tense.some((pattern) => pattern.test(name))
  if (!score.tense) score.detail.push(`tense ${name}`)
}

export const scoreRun = (run: ItemRun): ItemScore => {
  const item = evalItems.find((candidate) => candidate.id === run.id)
  if (!item) throw new Error(`Unknown item ${run.id}`)
  const score: ItemScore = {
    detail: [],
    englishSide: null,
    id: item.id,
    inflection: null,
    ipa: null,
    kind: item.kind,
    partOfSpeech: null,
    tense: null,
    valid: false,
  }
  if (run.error || !run.analysis) {
    score.detail.push(`error ${run.error}`)
    return score
  }

  const expectedSide = item.kind === 'phrase' && item.id.endsWith('-question') ? 'back' : 'front'
  score.englishSide = run.analysis.englishSide === expectedSide
  if (!score.englishSide) score.detail.push(`side ${run.analysis.englishSide}`)
  const missing = run.analysis.forms.filter(
    (form) => !run.entries.some((entry) => entry.form === form),
  )
  score.valid = score.englishSide && missing.length === 0
  if (missing.length) score.detail.push(`missing ${missing.join(',')}`)

  if (item.kind === 'word') scoreWord(item, run, score)
  else scorePhrase(item, run, score)
  return score
}

const rate = (scores: ItemScore[], key: keyof ItemScore) => {
  const checked = scores.filter((score) => typeof score[key] === 'boolean')
  const passed = checked.filter((score) => score[key] === true).length
  return { passed, total: checked.length, value: checked.length ? passed / checked.length : 0 }
}

const percent = ({ value }: { value: number }) => `${(value * 100).toFixed(1)}%`

if (import.meta.main) {
  const files = (await readdir(resultsDir)).filter((file) => file.endsWith('.json'))
  const rows: string[] = []
  const misses: string[] = []
  for (const file of files.sort()) {
    const { label, model, runs } = (await Bun.file(path.join(resultsDir, file)).json()) as {
      label?: string
      model: string
      runs: ItemRun[]
    }
    const name = label ?? model
    const scores = runs.map(scoreRun)
    const valid = rate(scores, 'valid')
    const ipa = rate(scores, 'ipa')
    const tense = rate(scores, 'tense')
    const cost = runs.reduce((sum, run) => sum + (run.usage?.cost ?? 0), 0)
    const latencies = runs.map((run) => run.latencyMs).sort((a, b) => a - b)
    const median = latencies[Math.floor(latencies.length / 2)] ?? 0
    const gate = valid.value >= 0.99 && ipa.value >= 0.9 && tense.value >= 0.95
    rows.push(
      `| \`${name}\` | ${percent(valid)} | ${percent(ipa)} | ${percent(rate(scores, 'partOfSpeech'))} | ${percent(rate(scores, 'inflection'))} | ${percent(tense)} | ${(median / 1000).toFixed(1)} s | US$ ${cost.toFixed(4)} | ${gate ? 'passa' : 'não passa'} |`,
    )
    const failed = scores.filter((score) => score.detail.length)
    misses.push(
      `\n### ${name}\n`,
      ...failed.map((score) => `- ${score.id}: ${score.detail.join('; ')}`),
    )
  }
  print(
    '| Modelo | JSON válido | IPA | Classe | Flexão | Tempo verbal | Latência (mediana) | Custo (60 itens) | Portão automático |',
  )
  print('| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |')
  print(rows.join('\n'))
  print(misses.join('\n'))
}
