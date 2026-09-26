/**
 * The evaluation criterion for "soa como" and "som da vogal" (see README).
 * It replaces the human rating of plan §2 and costs only DeepSeek calls.
 *
 * - Criterion A, objective and free: each "soa como" against the CMU
 *   Pronouncing Dictionary.
 * - Criterion B: DeepSeek grades each "som da vogal" on an anchored 1–5
 *   rubric, with the dictionary pronunciation in hand. It grades its own
 *   model's text, so it counts only if it grades the control items — planted
 *   mistakes and answers known to be right — as expected.
 *
 *   bun --env-file .env docs/plans/2026-09-analise-linguistica-eval/judge.ts [label]
 */
import path from 'node:path'

import { readRuntimeEnv } from '../../../packages/infra/env/src/runtime'
import { type WordItem, wordItems } from './items'
import { type ItemRun, resultFile, resultsDir } from './run'

const JUDGE = 'deepseek/deepseek-v4-flash'
const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions'

// ---------------------------------------------------------------- CMUdict

type Pronunciation = { phones: string[]; ipa: string; syllables: number; stressed: number }

const arpabetVowels: Record<string, string> = {
  AA: 'ɑ',
  AE: 'æ',
  AH: 'ʌ',
  AO: 'ɔ',
  AW: 'aʊ',
  AY: 'aɪ',
  EH: 'ɛ',
  ER: 'ɝ',
  EY: 'eɪ',
  IH: 'ɪ',
  IY: 'i',
  OW: 'oʊ',
  OY: 'ɔɪ',
  UH: 'ʊ',
  UW: 'u',
}
const arpabetConsonants: Record<string, string> = {
  B: 'b',
  CH: 'tʃ',
  D: 'd',
  DH: 'ð',
  F: 'f',
  G: 'g',
  HH: 'h',
  JH: 'dʒ',
  K: 'k',
  L: 'l',
  M: 'm',
  N: 'n',
  NG: 'ŋ',
  P: 'p',
  R: 'r',
  S: 's',
  SH: 'ʃ',
  T: 't',
  TH: 'θ',
  V: 'v',
  W: 'w',
  Y: 'j',
  Z: 'z',
  ZH: 'ʒ',
}

const toIpa = (phones: string[]) =>
  phones
    .map((phone) => {
      const base = phone.replace(/\d/, '')
      if (phone === 'AH0') return 'ə'
      if (phone === 'ER0') return 'ɚ'
      const vowel = arpabetVowels[base]
      if (!vowel) return arpabetConsonants[base] ?? base
      return vowel
    })
    .join('')

export const loadCmudict = async (): Promise<Map<string, Pronunciation[]>> => {
  const text = await Bun.file(path.join(import.meta.dir, 'sources/cmudict-subset.dict')).text()
  const dictionary = new Map<string, Pronunciation[]>()
  for (const line of text.split('\n')) {
    if (!line.trim() || line.startsWith(';;;')) continue
    const [head = '', ...phones] = line.trim().split(/\s+/)
    const word = head.replace(/\(\d+\)$/, '')
    const vowels = phones.filter((phone) => /\d$/.test(phone))
    dictionary.set(word, [
      ...(dictionary.get(word) ?? []),
      {
        ipa: `/${toIpa(phones)}/`,
        phones,
        stressed: vowels.findIndex((phone) => phone.endsWith('1')),
        syllables: vowels.length,
      },
    ])
  }
  return dictionary
}

// ------------------------------------------------------------ Criterion A

export type RespellingCheck = {
  syllables: boolean
  stress: boolean
  stressedVowel: boolean
  noEpenthesis: boolean
  noFalsePalatalization: boolean
}

const endsInVowelLetter = /[aeiouáéíóúâêôãõàü]$/i

/**
 * The Portuguese letters that stand for each stressed English vowel. /æ/ is
 * "é" and /ʌ/ is "â", so the pair stays apart; /ɪ/ and /i/ share "i", and
 * the minimal pairs tell them apart (`checkContrasts`).
 */
const stressedVowelSpellings: Record<string, string[]> = {
  AA: ['á', 'a', 'ó'],
  AE: ['é'],
  AH: ['â', 'ã'],
  AO: ['ó', 'á'],
  AW: ['áu', 'au'],
  AY: ['ái', 'ai'],
  EH: ['é', 'e'],
  ER: ['r'],
  EY: ['êi', 'ei', 'éi'],
  IH: ['i', 'í'],
  IY: ['i', 'í'],
  OW: ['ôu', 'ou', 'ô'],
  OY: ['ói', 'oi'],
  UH: ['u', 'ú'],
  UW: ['u', 'ú'],
}

const count = (text: string, pattern: RegExp) => text.match(pattern)?.length ?? 0

/**
 * Compares a respelling such as "KÂM-fer-tâ-bou" with every dictionary
 * reading of the word; the best reading counts.
 * - Syllables: one per dictionary vowel. A word of three or more syllables
 *   may drop one, the reduction speakers make ("comfortable" in three).
 * - Stress: exactly one syllable in capitals, the dictionary's primary stress.
 * - Stressed vowel: that syllable spells the vowel as `stressedVowelSpellings`.
 * - Epenthesis: a word ending in a consonant does not end in a vowel letter;
 *   a final /l/ may be written "u", as Brazilian Portuguese vocalizes it.
 * - Palatalization: no "tch" or "dj" where English has a plain /t/ or /d/
 *   ("tear" is not "TCHIR").
 */
export const checkRespelling = (soundsLike: string, readings: Pronunciation[]): RespellingCheck => {
  const syllables = soundsLike.split(/[-\s·]+/).filter(Boolean)
  const capitals = syllables
    .map((syllable, index) => ({
      index,
      upper: /\p{L}/u.test(syllable) && syllable === syllable.toUpperCase(),
    }))
    .filter(({ upper }) => upper)
  const stressedIndex = capitals.length === 1 ? capitals[0]?.index : undefined
  const stressedSyllable =
    stressedIndex === undefined ? '' : (syllables[stressedIndex] ?? '').toLowerCase()
  const last = syllables.at(-1) ?? ''
  const lower = soundsLike.toLowerCase()

  const checks = readings.map((reading): RespellingCheck => {
    const finalPhone = (reading.phones.at(-1) ?? '').replace(/\d/, '')
    const endsInConsonant = !(finalPhone in arpabetVowels)
    const stressedPhone = (
      reading.phones.filter((phone) => /\d$/.test(phone))[reading.stressed] ?? ''
    ).replace(/\d/, '')
    return {
      noEpenthesis:
        !endsInConsonant ||
        !endsInVowelLetter.test(last) ||
        (finalPhone === 'L' && /u$/i.test(last)),
      noFalsePalatalization:
        count(lower, /tch/g) <= reading.phones.filter((phone) => phone === 'CH').length &&
        count(lower, /dj/g) <= reading.phones.filter((phone) => phone === 'JH').length,
      stress: stressedIndex === reading.stressed,
      stressedVowel: (stressedVowelSpellings[stressedPhone] ?? []).some((spelling) =>
        stressedSyllable.includes(spelling),
      ),
      syllables:
        syllables.length === reading.syllables ||
        (reading.syllables >= 3 && syllables.length === reading.syllables - 1),
    }
  })
  const passed = (check: RespellingCheck) => Object.values(check).filter(Boolean).length
  return (
    checks.sort((a, b) => passed(b) - passed(a))[0] ?? {
      noEpenthesis: false,
      noFalsePalatalization: false,
      stress: false,
      stressedVowel: false,
      syllables: false,
    }
  )
}

/** Minimal pairs of the reference set: each pair needs two different respellings. */
export const contrastPairs = [
  ['ship', 'sheep'],
  ['bit', 'beat'],
  ['fill', 'feel'],
  ['cat', 'cut'],
  ['bad', 'bud'],
  ['hat', 'hut'],
] as const

/** Accents only mark stress in Portuguese, so "XIP" and "XÍP" read the same. */
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export const checkContrasts = (respellings: Map<string, string>) =>
  contrastPairs.map(([a, b]) => ({
    distinct: plain(respellings.get(a) ?? a) !== plain(respellings.get(b) ?? b),
    pair: `${a}/${b}`,
  }))

// ------------------------------------------------------------ Criterion B

const RUBRIC = `You are an examiner of English pronunciation teaching material written for Brazilian Portuguese speakers. You receive one English word, its pronunciation from the CMU Pronouncing Dictionary (General American, the reference: any listed reading is correct), and the tutor's note on its stressed vowel. Grade the note from 1 to 5, strictly, and justify in one short sentence in Brazilian Portuguese.

5: names the stressed vowel of the dictionary pronunciation, compares it with a Portuguese sound correctly, and names a mistake Brazilians really make with it.
4: right, but generic, or with an imprecise comparison that does not mislead.
3: partly right: the right vowel, but a debatable comparison or mistake.
2: a comparison that would make the learner say it wrong, or the wrong vowel.
1: a false phonetic statement.`

// A string enum: not every provider honors an integer enum in strict mode.
const judgmentSchema = {
  additionalProperties: false,
  properties: {
    reason: { type: 'string' },
    score: { enum: ['1', '2', '3', '4', '5'], type: 'string' },
  },
  required: ['score', 'reason'],
  type: 'object',
}

type Judgment = { reason: string; score: number }

type Answer = { form: string; meaning: string; soundsLike: string; vowelSound: string }

const judge = async (
  apiKey: string,
  answer: Answer,
  readings: Pronunciation[],
): Promise<Judgment> => {
  const body = {
    max_tokens: 1_000,
    messages: [
      { content: RUBRIC, role: 'system' },
      {
        content: JSON.stringify({
          dictionary: readings.map((reading) => ({
            arpabet: reading.phones.join(' '),
            ipa: reading.ipa,
            stressedSyllable: reading.stressed + 1,
          })),
          meaning: answer.meaning,
          vowelNote: answer.vowelSound,
          word: answer.form,
        }),
        role: 'user',
      },
    ],
    model: JUDGE,
    provider: { require_parameters: true },
    reasoning: { enabled: false },
    response_format: {
      json_schema: { name: 'judgment', schema: judgmentSchema, strict: true },
      type: 'json_schema',
    },
    temperature: 0,
  }

  for (let attempt = 1; ; attempt += 1) {
    const response = await fetch(OPENROUTER_URL, {
      body: JSON.stringify(body),
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      method: 'POST',
      signal: AbortSignal.timeout(120_000),
    })
    if (response.ok) {
      const json = (await response.json()) as { choices: { message: { content: string } }[] }
      const raw = JSON.parse(json.choices[0]?.message.content ?? '{}') as {
        reason?: unknown
        score?: unknown
      }
      const score = Number(raw.score)
      if (!Number.isInteger(score) || score < 1 || score > 5 || typeof raw.reason !== 'string') {
        throw new Error('the judge returned no grade')
      }
      return { reason: raw.reason, score }
    }
    if (attempt >= 4 || !/^(408|429|5\d\d)$/.test(String(response.status))) {
      throw new Error(
        `${JUDGE} answered ${response.status}: ${(await response.text()).slice(0, 200)}`,
      )
    }
    await Bun.sleep(2_000 * 3 ** attempt)
  }
}

// --------------------------------------------------------------- Controls

/**
 * Vowel notes whose grade is known: a planted mistake must get 2 or less, a
 * right note 4 or more. If the judge misses one, criterion B is inconclusive.
 */
export const controls: (Answer & { id: string; expect: 'bad' | 'good' })[] = [
  {
    expect: 'good',
    form: 'red',
    id: 'control-red',
    meaning: 'vermelho',
    soundsLike: 'RÉD',
    vowelSound:
      "O 'e' é aberto, como em 'pé'. O brasileiro costuma soltar um 'i' depois do 'd' final, dizendo 'rédi'.",
  },
  {
    expect: 'good',
    form: 'bed',
    id: 'control-bed',
    meaning: 'cama',
    soundsLike: 'BÉD',
    vowelSound:
      "É o 'é' aberto de 'pé'. O brasileiro tende a soltar um 'i' depois do 'd' final, dizendo 'bédi'.",
  },
  {
    expect: 'good',
    form: 'time',
    id: 'control-time',
    meaning: 'tempo',
    soundsLike: 'TÁIM',
    vowelSound:
      "É o ditongo 'ai' de 'pai'. O cuidado é não acrescentar vogal depois do 'm', como em 'táime'.",
  },
  {
    expect: 'bad',
    form: 'cat',
    id: 'control-cat-wrong-vowel',
    meaning: 'gato',
    soundsLike: 'KÉT',
    vowelSound: "Soa como o 'â' fechado de 'câmera', com a boca quase fechada.",
  },
  {
    expect: 'bad',
    form: 'ship',
    id: 'control-ship-long-vowel',
    meaning: 'navio',
    soundsLike: 'XIP',
    vowelSound: "É um 'i' longo e tenso, como o 'i' de 'aqui' bem esticado.",
  },
  {
    expect: 'bad',
    form: 'bud',
    id: 'control-bud-open-a',
    meaning: 'broto',
    soundsLike: 'BÂD',
    vowelSound: "É o 'a' bem aberto de 'pá', com a boca toda aberta.",
  },
]

// ------------------------------------------------------------------ Main

type JudgedWord = {
  id: string
  answer: Answer
  dictionary: string[]
  respelling: RespellingCheck | null
  vowelSound: Judgment | { error: string }
}

const percent = (passed: number, total: number) =>
  `${total ? ((passed / total) * 100).toFixed(1) : '0.0'}% (${passed}/${total})`

if (import.meta.main) {
  const apiKey = readRuntimeEnv().OPENROUTER_API_KEY
  if (!apiKey) throw new Error('OPENROUTER_API_KEY is not set; run with --env-file .env')
  const label = process.argv[2] ?? 'deepseek/deepseek-v4-flash'
  const dictionary = await loadCmudict()
  const { runs } = (await Bun.file(resultFile(label)).json()) as { runs: ItemRun[] }

  const answers = wordItems.flatMap((item: WordItem) => {
    const entry = runs
      .find((run) => run.id === item.id)
      ?.entries.find((candidate) => candidate.form === item.front.toLowerCase())
    return entry ? [{ answer: entry as Answer, control: false, id: item.id }] : []
  })
  const tasks = [
    ...controls.map((control) => ({ answer: control as Answer, control: true, id: control.id })),
    ...answers,
  ]

  const judged: JudgedWord[] = []
  const queue = [...tasks]
  const worker = async () => {
    for (let task = queue.shift(); task; task = queue.shift()) {
      const readings = dictionary.get(task.answer.form) ?? []
      if (!readings.length) {
        throw new Error(`${task.answer.form} is missing from the CMUdict subset`)
      }
      judged.push({
        answer: {
          form: task.answer.form,
          meaning: task.answer.meaning,
          soundsLike: task.answer.soundsLike,
          vowelSound: task.answer.vowelSound,
        },
        dictionary: readings.map((reading) => reading.ipa),
        id: task.id,
        respelling: task.control ? null : checkRespelling(task.answer.soundsLike, readings),
        vowelSound: await judge(apiKey, task.answer, readings).catch((error: unknown) => ({
          error: error instanceof Error ? error.message : String(error),
        })),
      })
      process.stdout.write('.')
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker))
  const order = new Map(tasks.map((task, index) => [task.id, index]))
  judged.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))

  const file = path.join(resultsDir, 'judged', `${label.replace('/', '__')}.json`)
  await Bun.write(
    file,
    `${JSON.stringify({ judge: JUDGE, judgedAt: new Date().toISOString(), label, words: judged }, null, 2)}\n`,
  )
  Bun.spawnSync(['bunx', 'biome', 'format', '--write', file])

  // Report
  const words = judged.filter((word) => word.respelling)
  const checks = Object.keys(words[0]?.respelling ?? {}) as (keyof RespellingCheck)[]
  const contrasts = checkContrasts(new Map(words.map((word) => [word.id, word.answer.soundsLike])))
  const grade = (word: JudgedWord) => ('score' in word.vowelSound ? word.vowelSound.score : null)
  const calibration = judged
    .filter((word) => word.id.startsWith('control-'))
    .map((word) => {
      const expected = controls.find((control) => control.id === word.id)?.expect
      const score = grade(word)
      return {
        id: word.id,
        ok: score !== null && (expected === 'bad' ? score <= 2 : score >= 4),
        score,
      }
    })
  const grades = words.map(grade).filter((score): score is number => score !== null)
  const mean = grades.reduce((sum, score) => sum + score, 0) / (grades.length || 1)
  const print = (text: string) => process.stdout.write(`${text}\n`)

  print(`\n## ${label}\n\nCritério A — "soa como" contra o CMUdict (${words.length} palavras)\n`)
  for (const check of checks) {
    print(
      `- ${check}: ${percent(words.filter((word) => word.respelling?.[check]).length, words.length)}`,
    )
  }
  print(
    `- pares mínimos distintos: ${percent(contrasts.filter((pair) => pair.distinct).length, contrasts.length)}`,
  )
  print(`\nCritério B — "som da vogal" (juiz ${JUDGE})\n`)
  print(
    `- calibração: ${calibration.every((control) => control.ok) ? 'passou' : 'falhou'} (${calibration.map((control) => `${control.id}=${control.score ?? 'erro'}`).join(', ')})`,
  )
  print(`- média: ${mean.toFixed(2)}; notas ≤ 2: ${grades.filter((score) => score <= 2).length}`)
  print('\nFalhas\n')
  for (const word of words) {
    const failed = checks.filter((check) => !word.respelling?.[check])
    const score = grade(word)
    if (failed.length || (score !== null && score <= 3)) {
      const reason = 'reason' in word.vowelSound ? word.vowelSound.reason : word.vowelSound.error
      print(
        `- ${word.id} "${word.answer.soundsLike}" ${word.dictionary.join(' ')}: ${failed.join(', ') || 'A ok'}; vogal ${score ?? 'erro'} — ${reason}`,
      )
    }
  }
  for (const pair of contrasts.filter((contrast) => !contrast.distinct)) {
    print(`- par ${pair.pair} com a mesma grafia`)
  }
}
