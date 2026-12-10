import { describe, expect, it } from 'vitest'
import type { PracticeSet, QuestionItem } from './content/schema'
import { countAnswered, scoreItem, scoreSet } from './scoring'

const options = ['A', 'B', 'C', 'D', 'E'].map((id) => ({ id, text: `Option ${id}` }))

const single: QuestionItem = {
  id: 'single',
  numbers: [1],
  prompt: 'Pick one',
  options: options.slice(0, 4),
  answer: ['B'],
  explanation: 'Because.',
  evidence: [{ paragraphId: 'p1', quote: 'x' }],
}

const chooseTwo: QuestionItem = {
  id: 'choose-two',
  numbers: [2, 3],
  prompt: 'Pick two',
  options,
  answer: ['B', 'C'],
  explanation: 'Because.',
  evidence: [{ paragraphId: 'p1', quote: 'x' }],
}

const completion: QuestionItem = {
  id: 'completion',
  numbers: [1],
  prompt: 'Leave items in the ___.',
  maxWords: 2,
  answer: ['side room', 'back office'],
  explanation: 'Either location is allowed.',
  evidence: [{ paragraphId: 'p1', quote: 'Leave items in the side room or the back office.' }],
}

describe('scoreItem', () => {
  it('scores single choice', () => {
    expect(scoreItem(single, 'single-choice', ['B'])).toMatchObject({ earnedMarks: 1, maxMarks: 1, status: 'correct' })
    expect(scoreItem(single, 'single-choice', ['A'])).toMatchObject({ earnedMarks: 0, status: 'incorrect' })
  })

  it.each([
    { response: undefined, earned: 0, status: 'unanswered', missed: ['B', 'C'] },
    { response: [], earned: 0, status: 'unanswered', missed: ['B', 'C'] },
    { response: ['B'], earned: 1, status: 'partial', missed: ['C'] },
    { response: ['C', 'B'], earned: 2, status: 'correct', missed: [] },
    { response: ['A', 'C'], earned: 1, status: 'partial', missed: ['B'] },
    { response: ['A', 'D'], earned: 0, status: 'incorrect', missed: ['B', 'C'] },
    { response: ['B', 'B'], earned: 1, status: 'partial', missed: ['C'] },
    { response: ['B', 'Z'], earned: 1, status: 'partial', missed: ['C'] },
    { response: ['A', 'B', 'C'], earned: 0, status: 'incorrect', missed: ['B', 'C'] },
  ])('scores Choose TWO response $response as $earned marks', ({ response, earned, status, missed }) => {
    const result = scoreItem(chooseTwo, 'multi-choice', response)
    expect(result.earnedMarks).toBe(earned)
    expect(result.maxMarks).toBe(2)
    expect(result.status).toBe(status)
    expect(result.missedAnswers).toEqual(missed)
  })

  it('removes duplicates before checking the selection limit', () => {
    expect(scoreItem(chooseTwo, 'multi-choice', ['B', 'B', 'C']).overLimit).toBe(false)
  })

  it.each([
    { response: '  SIDE   Room  ', marks: 1, status: 'correct', overLimit: false },
    { response: 'back office', marks: 1, status: 'correct', overLimit: false },
    { response: 'side rooms', marks: 0, status: 'incorrect', overLimit: false },
    { response: 'the side room', marks: 0, status: 'incorrect', overLimit: true },
    { response: '   ', marks: 0, status: 'unanswered', overLimit: false },
  ])('marks sentence completion "$response" as $status', ({ response, marks, status, overLimit }) => {
    const result = scoreItem(completion, 'sentence-completion', response)
    expect(result).toMatchObject({ earnedMarks: marks, maxMarks: 1, status, overLimit })
    expect(result.missedAnswers).toEqual(marks ? [] : completion.answer)
  })
})

describe('set totals', () => {
  const set = {
    stimulus: { kind: 'text', passages: [] },
    questionGroups: [
      { id: 'g1', type: 'single-choice', instructions: '', items: [single] },
      { id: 'g2', type: 'multi-choice', instructions: '', items: [chooseTwo] },
    ],
  } as unknown as PracticeSet

  it('totals marks by question type', () => {
    const result = scoreSet(set, { single: ['B'], 'choose-two': ['B', 'D'] })
    expect(result).toMatchObject({ earnedMarks: 2, maxMarks: 3 })
    expect(result.byType).toEqual({ 'single-choice': { earned: 1, max: 1 }, 'multi-choice': { earned: 1, max: 2 } })
  })

  it('counts each question number covered by a Choose TWO item', () => {
    expect(countAnswered(set, {})).toEqual({ answered: 0, total: 3 })
    expect(countAnswered(set, { 'choose-two': ['B'] })).toEqual({ answered: 1, total: 3 })
    expect(countAnswered(set, { single: ['A'], 'choose-two': ['B', 'C'] })).toEqual({ answered: 3, total: 3 })
  })

  it('ignores inherited Object members for item ids such as constructor', () => {
    const protoSet = {
      questionGroups: [{ id: 'g1', type: 'single-choice', instructions: '', items: [{ ...single, id: 'constructor' }] }],
    } as unknown as PracticeSet
    expect(countAnswered(protoSet, {})).toEqual({ answered: 0, total: 1 })
    expect(scoreSet(protoSet, {}).items[0].status).toBe('unanswered')
  })
})
