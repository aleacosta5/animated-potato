import type { Attempt } from './attempts'
import type { PracticeSet, QuestionItem } from './content/schema'
import { scoreSet, type SetResult } from './scoring'

export type AttemptReview =
  | { status: 'ready'; set: PracticeSet; result: SetResult }
  | { status: 'missing-set' }
  | { status: 'version-mismatch'; set: PracticeSet }
  | { status: 'inconsistent-score'; set: PracticeSet }

function responsesMatchSet(set: PracticeSet, responses: Attempt['responses']): boolean {
  const items = new Map<string, QuestionItem>(
    set.questionGroups.flatMap((group) => group.items.map((item) => [item.id, item] as const)),
  )
  for (const [itemId, response] of Object.entries(responses)) {
    const item = items.get(itemId)
    if (!item) return false
    if ('maxWords' in item) {
      if (typeof response !== 'string') return false
    } else {
      if (!Array.isArray(response) || new Set(response).size !== response.length) return false
      const validOptions = new Set(item.options.map((option) => option.id))
      if (response.some((id) => !validOptions.has(id))) return false
    }
  }
  return true
}

export function reviewAttempt(attempt: Attempt, set: PracticeSet | undefined): AttemptReview {
  if (!set || set.id !== attempt.setId) return { status: 'missing-set' }
  if (set.version !== attempt.setVersion) return { status: 'version-mismatch', set }
  if (!responsesMatchSet(set, attempt.responses)) return { status: 'inconsistent-score', set }

  const result = scoreSet(set, attempt.responses)
  if (result.earnedMarks !== attempt.earnedMarks || result.maxMarks !== attempt.maxMarks) {
    return { status: 'inconsistent-score', set }
  }

  return { status: 'ready', set, result }
}
