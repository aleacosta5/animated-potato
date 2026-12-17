import { describe, expect, it } from 'vitest'
import type { Attempt } from './attempts'
import { findPracticeSet } from './content'
import { summarizeReadingPerformance } from './readingPerformance'

const set = findPracticeSet('community-centre-notices')!

const attempt: Attempt = {
  id: '00000000-0000-4000-8000-000000000001',
  setId: set.id,
  setTitle: set.title,
  setVersion: set.version,
  section: set.section,
  completedAt: '2026-12-01T10:00:00.09Z',
  earnedMarks: 1,
  maxMarks: 8,
  responses: { 'q7-8-true-statements': ['B'] },
}

describe('summarizeReadingPerformance', () => {
  it('uses completion instants and counts samples separately from marks', () => {
    const retry: Attempt = {
      ...attempt,
      id: '00000000-0000-4000-8000-000000000002',
      completedAt: '2026-12-01T10:00:00.091Z',
      earnedMarks: 0,
      responses: { 'q7-8-true-statements': ['A', 'B', 'C'] },
    }
    const anotherRetry: Attempt = {
      ...attempt,
      id: '00000000-0000-4000-8000-000000000003',
      completedAt: '2026-12-01T10:00:00.0911Z',
      responses: { 'q1-saturday-closing': ['B'] },
    }

    const { first, retry: retries } = summarizeReadingPerformance([anotherRetry, retry, attempt], [set])

    expect(first.byType).toEqual({
      'single-choice': { earned: 0, possible: 6, attempts: 1 },
      'multi-choice': { earned: 1, possible: 2, attempts: 1 },
    })
    expect(retries.byType).toEqual({
      'single-choice': { earned: 1, possible: 12, attempts: 2 },
      'multi-choice': { earned: 0, possible: 4, attempts: 2 },
    })
  })

  it('counts an incompatible first attempt before classifying retries and treats versions separately', () => {
    const currentFirst = { ...attempt, earnedMarks: 7 }
    const currentRetry = {
      ...attempt,
      id: '00000000-0000-4000-8000-000000000000',
      completedAt: '2026-12-01T10:00:00.0901Z',
    }
    const otherVersion = {
      ...attempt,
      id: '00000000-0000-4000-8000-000000000003',
      setVersion: set.version + 1,
      completedAt: '2026-11-30T10:00:00Z',
    }
    const missingSet = {
      ...attempt,
      id: '00000000-0000-4000-8000-000000000004',
      setId: 'missing-set',
    }

    const summary = summarizeReadingPerformance([currentRetry, otherVersion, missingSet, currentFirst], [set])
    expect(summary.first).toEqual({ unavailable: 3, byType: {} })
    expect(summary.retry.unavailable).toBe(0)
    expect(summary.retry.byType['multi-choice']).toEqual({ earned: 1, possible: 2, attempts: 1 })
  })
})
