import { describe, expect, test } from 'bun:test'
import { ok } from '@twincam/core/result'
import type { StudyProgress, StudyRepository } from '@twincam/core/study'

import type { ActorResolution, ActorResolver } from '../auth'
import { createStudyRoutes } from './study.routes'

const progress: StudyProgress = {
  achievements: [
    { key: 'first_session', unlockedAt: '2026-09-20T10:00:00.000Z' },
    { key: 'streak_5', unlockedAt: null },
    { key: 'accuracy_90', unlockedAt: null },
  ],
  averageAccuracy: 80,
  cardsStudied: 10,
  completedSessions: 1,
  currentStreak: 1,
  dailyActivity: Array.from({ length: 7 }, (_, index) => ({
    answers: 0,
    correct: 0,
    date: `2026-09-${String(14 + index).padStart(2, '0')}`,
  })),
  level: 1,
  totalXp: 80,
  xpIntoLevel: 80,
  xpToNextLevel: 170,
}

const actor: ActorResolver = async (): Promise<ActorResolution> => ({
  ok: true,
  context: {
    organizationId: 'workspace_1',
    organizationName: 'Workspace One',
    organizationSlug: 'workspace-one',
    role: 'member',
    userId: 'user_1',
  },
})

const anonymous: ActorResolver = async () => ({
  ok: false,
  status: 401,
  code: 'unauthenticated',
  message: 'Authentication required.',
})

const unexpected = () => {
  throw new Error('Not exercised by this suite')
}

const getProgress = (resolveActor: ActorResolver, seen: string[]) => {
  const repository: StudyRepository = {
    abandonSession: unexpected,
    answerCard: unexpected,
    getProgress: async ({ userId }) => {
      seen.push(userId)
      return ok(progress)
    },
    getSession: unexpected,
    startSession: unexpected,
  }
  return createStudyRoutes({
    createRepository: (organizationId) => {
      seen.push(organizationId)
      return repository
    },
    resolveActor,
  }).handle(new Request('http://localhost/api/study/sessions/progress'))
}

describe('study progress route', () => {
  test("answers the actor's progress in the actor's workspace", async () => {
    const seen: string[] = []

    const response = await getProgress(actor, seen)

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ progress })
    expect(seen).toEqual(['workspace_1', 'user_1'])
  })

  test('refuses an anonymous request before reaching the repository', async () => {
    const seen: string[] = []

    const response = await getProgress(anonymous, seen)

    expect(response.status).toBe(401)
    expect(seen).toEqual([])
  })
})
