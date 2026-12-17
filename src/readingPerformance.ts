import { reviewAttempt } from './attemptReview'
import type { Attempt } from './attempts'
import type { PracticeSet, QuestionType } from './content/schema'

export interface QuestionTypePerformance {
  earned: number
  possible: number
  attempts: number
}

interface CohortPerformance {
  byType: Partial<Record<QuestionType, QuestionTypePerformance>>
  unavailable: number
}

function fractionalSeconds(timestamp: string): string {
  // Saved UTC timestamps can include precision beyond Date.parse's milliseconds.
  return timestamp.match(/\.(\d+)Z$/)?.[1].replace(/0+$/, '') ?? ''
}

export function summarizeReadingPerformance(attempts: readonly Attempt[], sets: readonly PracticeSet[]) {
  const first: CohortPerformance = { byType: {}, unavailable: 0 }
  const retry: CohortPerformance = { byType: {}, unavailable: 0 }
  const setsById = new Map(sets.map((set) => [set.id, set]))
  const seen = new Set<string>()
  const chronological = attempts.map((attempt) => ({
    attempt,
    instant: Date.parse(attempt.completedAt),
    fraction: fractionalSeconds(attempt.completedAt),
  })).sort((a, b) => a.instant - b.instant || a.fraction.localeCompare(b.fraction) ||
    a.attempt.id.localeCompare(b.attempt.id))

  for (const { attempt } of chronological) {
    const key = JSON.stringify([attempt.setId, attempt.setVersion])
    const cohort = seen.has(key) ? retry : first
    seen.add(key)

    const review = reviewAttempt(attempt, setsById.get(attempt.setId))
    if (review.status !== 'ready') {
      cohort.unavailable += 1
      continue
    }

    for (const [type, marks] of Object.entries(review.result.byType)) {
      const entry = (cohort.byType[type as QuestionType] ??= { earned: 0, possible: 0, attempts: 0 })
      entry.earned += marks.earned
      entry.possible += marks.max
      entry.attempts += 1
    }
  }

  return { first, retry }
}
