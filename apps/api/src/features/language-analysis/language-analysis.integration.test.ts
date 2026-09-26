import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import type {
  AnalyzerRequest,
  LanguageAnalyzer,
  LexiconEntry,
} from '@twincam/core/language-analysis'
import { processAnalysisJob } from '@twincam/core/language-analysis'
import { isOk } from '@twincam/core/result'
import { db } from '@twincam/infra-database/client'
import {
  analysisJobs,
  flashcardAnalyses,
  flashcards,
  lexiconEntries,
  organizations,
  users,
} from '@twincam/infra-database/schema'
import { WORKSPACE_RUNTIME_ROLE, withWorkspaceTransaction } from '@twincam/infra-database/workspace'
import { and, eq, inArray, sql } from 'drizzle-orm'

import { requirePostgres } from '../../test/postgres'
import { createDrizzleCollectionsRepository } from '../collections/repository'
import { createAnalysisOperations } from './analysis-persistence'
import { MAX_ATTEMPTS } from './analysis-worker'
import {
  createDrizzleAnalysisQueue,
  createDrizzleAnalysisRequestsRepository,
  createDrizzleAnalysisStore,
} from './repository'

const createdOrganizationIds: string[] = []
const userId = `user_${crypto.randomUUID()}`
// Lexicon rows are global; this model name marks the ones this run wrote.
const testModel = `test-model-${crypto.randomUUID()}`
const store = createDrizzleAnalysisStore({ model: testModel })
const queue = createDrizzleAnalysisQueue()

/** A word no real card has, so the shared lexicon never already knows it. */
const unknownWord = () =>
  Array.from({ length: 10 }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join(
    '',
  )

const entry = (form: string): LexiconEntry => ({
  form,
  forms: null,
  inflection: null,
  ipa: `/${form}/`,
  lemma: form,
  meaning: `significado de ${form}`,
  partOfSpeech: 'noun',
  soundsLike: form.toUpperCase(),
  vowelSound: 'Vogal curta.',
})

/** Describes every form it is asked for, and records the request. */
const recordingAnalyzer = () => {
  const requests: AnalyzerRequest[] = []
  const analyzer: LanguageAnalyzer = {
    analyze: async (request) => {
      requests.push(request)
      const side = request.englishSide ?? 'front'
      return {
        context: request.withContext ? { grammarTip: null, ipa: '/frase/', words: [] } : null,
        englishSide: side,
        words: request.forms[side].map(entry),
      }
    },
  }
  return { analyzer, requests }
}

const createOrganization = async (): Promise<string> => {
  const id = `org_${crypto.randomUUID()}`
  await db.insert(organizations).values({ id, name: `Workspace ${id}`, slug: id })
  createdOrganizationIds.push(id)
  return id
}

const createCollection = (organizationId: string, language: 'en' | null = 'en') =>
  createDrizzleCollectionsRepository(organizationId).createCollection({
    collectionId: `collection_${crypto.randomUUID()}`,
    createdByUserId: userId,
    description: null,
    language,
    name: language ? 'Inglês' : 'Harry Potter',
  })

const createFlashcard = async (
  organizationId: string,
  collectionId: string,
  front: string,
  back: string,
) => {
  const result = await createDrizzleCollectionsRepository(organizationId).createFlashcard({
    back,
    collectionId,
    flashcardId: `flashcard_${crypto.randomUUID()}`,
    front,
  })
  if (!isOk(result)) throw new Error('Expected the flashcard to be created')
  return result.value
}

const analysisOf = async (organizationId: string, flashcardId: string) =>
  (
    await withWorkspaceTransaction(organizationId, (tx) =>
      createAnalysisOperations(tx, organizationId).loadCardAnalyses([flashcardId]),
    )
  ).get(flashcardId) ?? null

// The workspace role cannot read the queue; the test reads it as the owner.
const jobsFor = (flashcardId: string) =>
  db
    .select({ attempts: analysisJobs.attempts, status: analysisJobs.status })
    .from(analysisJobs)
    .where(eq(analysisJobs.flashcardId, flashcardId))

const failureText = (error: unknown): string => {
  const messages: string[] = []
  let current: unknown = error
  while (current instanceof Error) {
    messages.push(current.message)
    current = current.cause
  }
  return messages.join(' | ')
}

const rejectionOf = (operation: Promise<unknown>): Promise<unknown> =>
  operation.then(
    () => null,
    (error: unknown) => error,
  )

beforeAll(async () => {
  await requirePostgres(['flashcard_analyses', 'analysis_jobs', 'lexicon_entries'])
  await db.insert(users).values({ email: `${userId}@twincam.test`, id: userId, name: 'Actor' })
})

afterAll(async () => {
  for (const organizationId of createdOrganizationIds) {
    await db.delete(organizations).where(eq(organizations.id, organizationId))
  }
  await db.delete(users).where(eq(users.id, userId))
  await db.delete(lexiconEntries).where(eq(lexiconEntries.model, testModel))
})

describe('analysis queue (outbox)', () => {
  test('a card in a language collection is created with its pending analysis and job', async () => {
    const organizationId = await createOrganization()
    const collection = await createCollection(organizationId)
    const card = await createFlashcard(organizationId, collection.id, 'running', 'correndo')

    expect(await analysisOf(organizationId, card.id)).toEqual({ status: 'pending' })
    expect(await jobsFor(card.id)).toEqual([{ attempts: 0, status: 'pending' }])
  })

  test('a card in a collection without a language gets no analysis', async () => {
    const organizationId = await createOrganization()
    const collection = await createCollection(organizationId, null)
    const card = await createFlashcard(organizationId, collection.id, 'Quem?', 'Dumbledore.')

    expect(await analysisOf(organizationId, card.id)).toBeNull()
    expect(await jobsFor(card.id)).toEqual([])
  })

  test('editing a face requeues once; editing only the notes does not', async () => {
    const organizationId = await createOrganization()
    const collection = await createCollection(organizationId)
    const card = await createFlashcard(organizationId, collection.id, 'run', 'correr')
    const repository = createDrizzleCollectionsRepository(organizationId)

    await repository.updateFlashcard({
      collectionId: collection.id,
      flashcardId: card.id,
      notes: 'x',
    })
    await repository.updateFlashcard({
      collectionId: collection.id,
      flashcardId: card.id,
      front: 'ran',
    })
    await repository.updateFlashcard({
      collectionId: collection.id,
      flashcardId: card.id,
      back: 'correu',
    })

    // Still one waiting job: the partial unique index folds the edits together.
    expect(await jobsFor(card.id)).toEqual([{ attempts: 0, status: 'pending' }])
  })

  test('giving a collection a language queues the cards it already has', async () => {
    const organizationId = await createOrganization()
    const collection = await createCollection(organizationId, null)
    const card = await createFlashcard(organizationId, collection.id, 'house', 'casa')

    await createDrizzleCollectionsRepository(organizationId).updateCollection({
      collectionId: collection.id,
      language: 'en',
    })

    expect(await analysisOf(organizationId, card.id)).toEqual({ status: 'pending' })
    expect(await jobsFor(card.id)).toHaveLength(1)
  })

  test('a card whose job skipped while its collection had no language is queued again when the language returns', async () => {
    const organizationId = await createOrganization()
    const collection = await createCollection(organizationId)
    const card = await createFlashcard(organizationId, collection.id, 'house', 'casa')
    const repository = createDrizzleCollectionsRepository(organizationId)

    await repository.updateCollection({ collectionId: collection.id, language: null })
    expect(
      await processAnalysisJob(
        { flashcardId: card.id, organizationId },
        { analyzer: recordingAnalyzer().analyzer, store },
      ),
    ).toEqual({ status: 'skipped' })
    await db.delete(analysisJobs).where(eq(analysisJobs.flashcardId, card.id))

    await repository.updateCollection({ collectionId: collection.id, language: 'en' })

    expect(await analysisOf(organizationId, card.id)).toEqual({ status: 'pending' })
    expect(await jobsFor(card.id)).toEqual([{ attempts: 0, status: 'pending' }])
  })

  test('a failed card write leaves neither analysis nor job behind', async () => {
    const organizationId = await createOrganization()
    const collection = await createCollection(organizationId)
    const flashcardId = `flashcard_${crypto.randomUUID()}`

    const failure = await rejectionOf(
      withWorkspaceTransaction(organizationId, async (tx) => {
        await tx.insert(flashcards).values({
          back: 'correr',
          collectionId: collection.id,
          front: 'run',
          id: flashcardId,
          organizationId,
        })
        await createAnalysisOperations(tx, organizationId).enqueueFlashcards([flashcardId])
        throw new Error('write failed after the enqueue')
      }),
    )

    expect(failureText(failure)).toContain('write failed after the enqueue')
    expect(await jobsFor(flashcardId)).toEqual([])
    const leftovers = await db
      .select({ id: flashcardAnalyses.flashcardId })
      .from(flashcardAnalyses)
      .where(eq(flashcardAnalyses.flashcardId, flashcardId))
    expect(leftovers).toEqual([])
  })
})

describe('analysis worker persistence', () => {
  test('analyzes a card once and serves the next card with the same word from the lexicon', async () => {
    const organizationId = await createOrganization()
    const collection = await createCollection(organizationId)
    const word = unknownWord()
    const phrase = await createFlashcard(
      organizationId,
      collection.id,
      `I ${word} it.`,
      'Eu faço isso.',
    )
    const single = await createFlashcard(organizationId, collection.id, word, 'ação')
    const { analyzer, requests } = recordingAnalyzer()

    const first = await processAnalysisJob(
      { flashcardId: phrase.id, organizationId },
      { analyzer, store },
    )
    const second = await processAnalysisJob(
      { flashcardId: single.id, organizationId },
      { analyzer, store },
    )

    expect(first).toEqual({ analyzerCalled: true, generatedForms: 1, status: 'completed' })
    expect(second).toEqual({ analyzerCalled: false, generatedForms: 0, status: 'completed' })
    expect(requests).toHaveLength(1)
    expect(await analysisOf(organizationId, phrase.id)).toMatchObject({
      englishSide: 'front',
      ipa: '/frase/',
      status: 'ready',
      words: [{ form: word, meaning: `significado de ${word}` }],
    })
    expect(await analysisOf(organizationId, single.id)).toMatchObject({
      ipa: `/${word}/`,
      status: 'ready',
    })
  })

  test('drops the result of a card edited while it was analyzed', async () => {
    const organizationId = await createOrganization()
    const collection = await createCollection(organizationId)
    const card = await createFlashcard(organizationId, collection.id, 'I run.', 'Eu corro.')
    const job = { flashcardId: card.id, organizationId }
    const loaded = await store.loadPendingCard(job)
    if (!loaded) throw new Error('Expected a pending card')

    await createDrizzleCollectionsRepository(organizationId).updateFlashcard({
      collectionId: collection.id,
      flashcardId: card.id,
      front: 'I ran.',
    })

    expect(
      await store.completeAnalysis(job, loaded, { context: null, englishSide: 'front', forms: [] }),
    ).toBe(false)
    expect(await analysisOf(organizationId, card.id)).toEqual({ status: 'pending' })
  })

  test('two workers never claim the same job', async () => {
    const organizationId = await createOrganization()
    const collection = await createCollection(organizationId)
    const cards = await Promise.all(
      Array.from({ length: 6 }, (_, index) =>
        createFlashcard(organizationId, collection.id, `word ${index}`, `palavra ${index}`),
      ),
    )
    const ours = new Set(cards.map((card) => card.id))

    const [left, right] = await Promise.all([queue.claimJobs(100), queue.claimJobs(100)])
    const claimed = [...left, ...right]
    // The dev database is shared: return other jobs untouched.
    for (const job of claimed.filter((item) => !ours.has(item.flashcardId))) {
      await queue.rescheduleJob({ ...job, attempts: job.attempts - 1 }, 0, '')
    }

    const ids = claimed.map((job) => job.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(claimed.filter((job) => ours.has(job.flashcardId))).toHaveLength(cards.length)
  })

  test('a job that runs out of retries marks the card failed, and a retry queues it again', async () => {
    const organizationId = await createOrganization()
    const collection = await createCollection(organizationId)
    const card = await createFlashcard(organizationId, collection.id, 'walk', 'andar')
    const [job] = await db
      .update(analysisJobs)
      .set({ attempts: 1, status: 'processing' })
      .where(eq(analysisJobs.flashcardId, card.id))
      .returning({
        attempts: analysisJobs.attempts,
        flashcardId: analysisJobs.flashcardId,
        id: analysisJobs.id,
        organizationId: analysisJobs.organizationId,
      })
    if (!job) throw new Error('Expected the job')

    await queue.giveUpJob(job)
    expect(await analysisOf(organizationId, card.id)).toEqual({ status: 'failed' })
    expect(await jobsFor(card.id)).toEqual([])

    const requests = createDrizzleAnalysisRequestsRepository(organizationId)
    expect(
      await requests.retryAnalysis({ collectionId: collection.id, flashcardId: card.id }),
    ).toEqual({ ok: true, value: undefined })
    expect(await analysisOf(organizationId, card.id)).toEqual({ status: 'pending' })
    expect(await jobsFor(card.id)).toEqual([{ attempts: 0, status: 'pending' }])
  })

  test('giving up a job leaves a card edited meanwhile pending for its newer job', async () => {
    const organizationId = await createOrganization()
    const collection = await createCollection(organizationId)
    const card = await createFlashcard(organizationId, collection.id, 'walk', 'andar')
    const [job] = await db
      .update(analysisJobs)
      .set({ attempts: 1, status: 'processing' })
      .where(eq(analysisJobs.flashcardId, card.id))
      .returning({
        attempts: analysisJobs.attempts,
        flashcardId: analysisJobs.flashcardId,
        id: analysisJobs.id,
        organizationId: analysisJobs.organizationId,
      })
    if (!job) throw new Error('Expected the job')

    await createDrizzleCollectionsRepository(organizationId).updateFlashcard({
      collectionId: collection.id,
      flashcardId: card.id,
      front: 'walked',
    })
    await queue.giveUpJob(job)

    expect(await analysisOf(organizationId, card.id)).toEqual({ status: 'pending' })
    expect(await jobsFor(card.id)).toEqual([{ attempts: 0, status: 'pending' }])
  })

  test('giving up a job leaves a card pending while its newer job is already running', async () => {
    const organizationId = await createOrganization()
    const collection = await createCollection(organizationId)
    const card = await createFlashcard(organizationId, collection.id, 'jump', 'pular')
    const [job] = await db
      .update(analysisJobs)
      .set({ attempts: MAX_ATTEMPTS + 1, status: 'processing' })
      .where(eq(analysisJobs.flashcardId, card.id))
      .returning({
        attempts: analysisJobs.attempts,
        flashcardId: analysisJobs.flashcardId,
        id: analysisJobs.id,
        organizationId: analysisJobs.organizationId,
      })
    if (!job) throw new Error('Expected the job')
    await createDrizzleCollectionsRepository(organizationId).updateFlashcard({
      collectionId: collection.id,
      flashcardId: card.id,
      front: 'jumped',
    })
    await db
      .update(analysisJobs)
      .set({ status: 'processing' })
      .where(and(eq(analysisJobs.flashcardId, card.id), eq(analysisJobs.status, 'pending')))

    await queue.giveUpJob(job)

    expect(await analysisOf(organizationId, card.id)).toEqual({ status: 'pending' })
    expect(await jobsFor(card.id)).toEqual([{ attempts: 0, status: 'processing' }])
  })

  test('a failed card is queued again by new content or a retry, never by an edit that keeps it', async () => {
    const organizationId = await createOrganization()
    const collection = await createCollection(organizationId)
    const card = await createFlashcard(organizationId, collection.id, 'swim', 'nadar')
    const [job] = await db
      .update(analysisJobs)
      .set({ attempts: MAX_ATTEMPTS, status: 'processing' })
      .where(eq(analysisJobs.flashcardId, card.id))
      .returning({
        attempts: analysisJobs.attempts,
        flashcardId: analysisJobs.flashcardId,
        id: analysisJobs.id,
        organizationId: analysisJobs.organizationId,
      })
    if (!job) throw new Error('Expected the job')
    await queue.giveUpJob(job)
    const repository = createDrizzleCollectionsRepository(organizationId)

    await repository.updateFlashcard({
      collectionId: collection.id,
      flashcardId: card.id,
      notes: 'verbo',
    })
    await repository.updateCollection({
      collectionId: collection.id,
      language: 'en',
      name: 'Verbos',
    })

    expect(await analysisOf(organizationId, card.id)).toEqual({ status: 'failed' })
    expect(await jobsFor(card.id)).toEqual([])

    await repository.updateFlashcard({
      collectionId: collection.id,
      flashcardId: card.id,
      front: 'swam',
    })

    expect(await analysisOf(organizationId, card.id)).toEqual({ status: 'pending' })
    expect(await jobsFor(card.id)).toEqual([{ attempts: 0, status: 'pending' }])
  })

  test('a retry of a ready analysis is refused', async () => {
    const organizationId = await createOrganization()
    const collection = await createCollection(organizationId)
    const word = unknownWord()
    const card = await createFlashcard(organizationId, collection.id, word, 'ação')
    await processAnalysisJob(
      { flashcardId: card.id, organizationId },
      { analyzer: recordingAnalyzer().analyzer, store },
    )

    expect(
      await createDrizzleAnalysisRequestsRepository(organizationId).retryAnalysis({
        collectionId: collection.id,
        flashcardId: card.id,
      }),
    ).toMatchObject({ error: { code: 'analysis_already_ready', kind: 'conflict' }, ok: false })
  })
})

describe('analysis tenant isolation', () => {
  test('a workspace neither reads nor retries another workspace analysis', async () => {
    const owner = await createOrganization()
    const stranger = await createOrganization()
    const collection = await createCollection(owner)
    const card = await createFlashcard(owner, collection.id, 'run', 'correr')

    expect(await analysisOf(stranger, card.id)).toBeNull()
    const seen = await withWorkspaceTransaction(stranger, (tx) =>
      tx.select({ id: flashcardAnalyses.flashcardId }).from(flashcardAnalyses),
    )
    expect(seen).toEqual([])
    expect(
      await createDrizzleAnalysisRequestsRepository(stranger).retryAnalysis({
        collectionId: collection.id,
        flashcardId: card.id,
      }),
    ).toMatchObject({ error: { kind: 'not_found' }, ok: false })
  })

  test('WITH CHECK refuses an analysis or a job for another workspace', async () => {
    const owner = await createOrganization()
    const stranger = await createOrganization()
    const collection = await createCollection(owner)
    const card = await createFlashcard(owner, collection.id, 'run', 'correr')

    const foreignAnalysis = await rejectionOf(
      withWorkspaceTransaction(stranger, (tx) =>
        tx
          .insert(flashcardAnalyses)
          .values({ contentHash: 'x', flashcardId: card.id, organizationId: owner }),
      ),
    )
    expect(failureText(foreignAnalysis)).toMatch(/row-level security/i)

    const foreignJob = await rejectionOf(
      withWorkspaceTransaction(stranger, (tx) =>
        tx
          .insert(analysisJobs)
          .values({ flashcardId: card.id, id: crypto.randomUUID(), organizationId: owner }),
      ),
    )
    expect(failureText(foreignJob)).toMatch(/row-level security/i)
  })

  test('the composite key refuses an analysis or a job that claims another workspace card', async () => {
    const owner = await createOrganization()
    const stranger = await createOrganization()
    // No language: the owner's card has no analysis row the insert could collide with.
    const collection = await createCollection(owner, null)
    const card = await createFlashcard(owner, collection.id, 'run', 'correr')

    const claimedAnalysis = await rejectionOf(
      withWorkspaceTransaction(stranger, (tx) =>
        tx
          .insert(flashcardAnalyses)
          .values({ contentHash: 'x', flashcardId: card.id, organizationId: stranger }),
      ),
    )
    expect(failureText(claimedAnalysis)).toMatch(/flashcard_analyses_organization_flashcard_fk/i)

    const claimedJob = await rejectionOf(
      withWorkspaceTransaction(stranger, (tx) =>
        tx
          .insert(analysisJobs)
          .values({ flashcardId: card.id, id: crypto.randomUUID(), organizationId: stranger }),
      ),
    )
    expect(failureText(claimedJob)).toMatch(/analysis_jobs_organization_flashcard_fk/i)
  })

  test('the workspace role cannot read the queue nor write the shared lexicon', async () => {
    const organizationId = await createOrganization()

    const queueRead = await rejectionOf(
      withWorkspaceTransaction(organizationId, (tx) =>
        tx.select({ id: analysisJobs.id }).from(analysisJobs),
      ),
    )
    expect(failureText(queueRead)).toMatch(/permission denied/i)

    const lexiconWrite = await rejectionOf(
      withWorkspaceTransaction(organizationId, (tx) =>
        tx.insert(lexiconEntries).values({
          entry: entry('forged'),
          form: 'forged',
          language: 'en',
          model: testModel,
        }),
      ),
    )
    expect(failureText(lexiconWrite)).toMatch(/permission denied/i)
  })

  test('without workspace context no analysis is visible and nothing can be enqueued', async () => {
    const organizationId = await createOrganization()
    const collection = await createCollection(organizationId)
    const card = await createFlashcard(organizationId, collection.id, 'run', 'correr')

    const visible = await db.transaction(async (tx) => {
      await tx.execute(sql`set local role ${sql.raw(WORKSPACE_RUNTIME_ROLE)}`)
      return tx
        .select({ id: flashcardAnalyses.flashcardId })
        .from(flashcardAnalyses)
        .where(inArray(flashcardAnalyses.flashcardId, [card.id]))
    })
    expect(visible).toEqual([])

    const contextlessEnqueue = await rejectionOf(
      db.transaction(async (tx) => {
        await tx.execute(sql`set local role ${sql.raw(WORKSPACE_RUNTIME_ROLE)}`)
        await tx
          .insert(analysisJobs)
          .values({ flashcardId: card.id, id: crypto.randomUUID(), organizationId })
      }),
    )
    expect(failureText(contextlessEnqueue)).toMatch(/row-level security/i)
  })
})
