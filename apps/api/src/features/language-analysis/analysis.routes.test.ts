import { describe, expect, test } from 'bun:test'
import { conflictError, notFoundError } from '@twincam/core/errors'
import type { AnalysisRequestsRepository } from '@twincam/core/language-analysis'
import { err, ok } from '@twincam/core/result'

import type { ActorResolver } from '../auth'
import { createAnalysisRoutes } from './analysis.routes'

const member: ActorResolver = async () => ({
  context: {
    organizationId: 'workspace_1',
    organizationName: 'Workspace One',
    organizationSlug: 'workspace-one',
    role: 'member',
    userId: 'user_1',
  },
  ok: true,
})

const anonymous: ActorResolver = async () => ({
  code: 'unauthenticated',
  message: 'Authentication required.',
  ok: false,
  status: 401,
})

const retry = (
  retryAnalysis: AnalysisRequestsRepository['retryAnalysis'],
  resolveActor: ActorResolver = member,
) => {
  const received: string[] = []
  const response = createAnalysisRoutes({
    createRepository: (organizationId) => {
      received.push(organizationId)
      return { retryAnalysis }
    },
    resolveActor,
  }).handle(
    new Request('http://localhost/api/collections/collection-1/flashcards/card-1/analysis/retry', {
      method: 'POST',
    }),
  )
  return { received, response }
}

describe('POST /api/collections/:collectionId/flashcards/:flashcardId/analysis/retry', () => {
  test('queues the analysis for the actor workspace and answers 202', async () => {
    const calls: unknown[] = []
    const { received, response } = retry(async (input) => {
      calls.push(input)
      return ok(undefined)
    })

    const answer = await response
    expect(answer.status).toBe(202)
    expect(await answer.json()).toEqual({ queued: true })
    expect(received).toEqual(['workspace_1'])
    expect(calls).toEqual([{ collectionId: 'collection-1', flashcardId: 'card-1' }])
  })

  test.each([
    [notFoundError('analysis_not_found', 'x'), 404],
    [conflictError('analysis_already_ready', 'x'), 409],
  ] as const)('maps %p to %p', async (error, status) => {
    const answer = await retry(async () => err(error)).response
    expect(answer.status).toBe(status)
    expect(await answer.json()).toMatchObject({ error: { code: error.code } })
  })

  test('refuses an anonymous request', async () => {
    const answer = await retry(async () => ok(undefined), anonymous).response
    expect(answer.status).toBe(401)
  })
})
