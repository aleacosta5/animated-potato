import { describe, expect, it } from 'vitest'
import { reviewAttempt } from './attemptReview'
import type { Attempt } from './attempts'
import { findPracticeSet } from './content'
import { scoreSet } from './scoring'

const choiceSet = findPracticeSet('community-centre-notices')!
const mixedSet = findPracticeSet('tool-library-returns')!

function makeAttempt(set = choiceSet, responses: Attempt['responses'] = {}): Attempt {
  const result = scoreSet(set, responses)
  return {
    id: '00000000-0000-4000-8000-000000000001',
    setId: set.id,
    setTitle: set.title,
    setVersion: set.version,
    section: set.section,
    completedAt: '2026-12-01T10:00:00.000Z',
    earnedMarks: result.earnedMarks,
    maxMarks: result.maxMarks,
    responses,
  }
}

describe('reviewAttempt', () => {
  it('reconstructs details when set ID, version, responses, and marks match', () => {
    const attempt = makeAttempt(mixedSet, {
      'q1-scan-separately': ['A'],
      'q2-check-before-closing': ['B'],
      'q4-waiting-area': 'returns tray',
      'q5-damage-marker': 'the red tag',
    })

    const review = reviewAttempt(attempt, mixedSet)
    expect(review.status).toBe('ready')
    if (review.status === 'ready') {
      expect(review.result.earnedMarks).toBe(3)
      expect(review.result.maxMarks).toBe(6)
    }
  })

  it('reports missing-set when the set is absent or has a different ID', () => {
    const attempt = makeAttempt(choiceSet, {})
    expect(reviewAttempt(attempt, undefined)).toEqual({ status: 'missing-set' })
    expect(reviewAttempt(attempt, mixedSet)).toEqual({ status: 'missing-set' })
  })

  it('reports version-mismatch when the saved set version differs from current content', () => {
    const attempt = { ...makeAttempt(choiceSet, {}), setVersion: choiceSet.version + 1 }
    expect(reviewAttempt(attempt, choiceSet)).toEqual({ status: 'version-mismatch', set: choiceSet })
  })

  it('reports inconsistent-score when saved marks do not match reconstructed marks', () => {
    const attempt = { ...makeAttempt(choiceSet, {}), earnedMarks: 3 }
    expect(reviewAttempt(attempt, choiceSet)).toEqual({ status: 'inconsistent-score', set: choiceSet })

    const wrongMax = { ...makeAttempt(choiceSet, {}), maxMarks: 9 }
    expect(reviewAttempt(wrongMax, choiceSet)).toEqual({ status: 'inconsistent-score', set: choiceSet })
  })

  it('reports inconsistent-score when saved responses do not match the set items or option shapes', () => {
    const unknownItem = makeAttempt(choiceSet, { 'unknown-question': ['A'] })
    expect(reviewAttempt(unknownItem, choiceSet)).toEqual({ status: 'inconsistent-score', set: choiceSet })

    const wrongShapeForCompletion = makeAttempt(mixedSet, { 'q4-waiting-area': ['A'] })
    expect(reviewAttempt(wrongShapeForCompletion, mixedSet)).toEqual({ status: 'inconsistent-score', set: mixedSet })

    const wrongShapeForChoice = makeAttempt(mixedSet, { 'q1-scan-separately': 'True' })
    expect(reviewAttempt(wrongShapeForChoice, mixedSet)).toEqual({ status: 'inconsistent-score', set: mixedSet })

    const invalidOption = makeAttempt(mixedSet, { 'q1-scan-separately': ['Z'] })
    expect(reviewAttempt(invalidOption, mixedSet)).toEqual({ status: 'inconsistent-score', set: mixedSet })
  })

  it('does not silently deduplicate saved choices when reconstructing a review', () => {
    const attempt = makeAttempt(mixedSet, { 'q1-scan-separately': ['A', 'A'] })
    expect(reviewAttempt(attempt, mixedSet).status).toBe('inconsistent-score')
  })
})
