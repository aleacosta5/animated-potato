import { countCompletionWords, normalizeCompletionAnswer } from './content/completion'
import type { PracticeSet, QuestionItem, QuestionType, Responses } from './content/schema'

export type ItemStatus = 'correct' | 'partial' | 'incorrect' | 'unanswered'

export interface ItemResult {
  itemId: string
  type: QuestionType
  numbers: number[]
  maxMarks: number
  earnedMarks: number
  selected: string[]
  missedAnswers: string[]
  overLimit: boolean
  status: ItemStatus
}

export interface SetResult {
  items: ItemResult[]
  earnedMarks: number
  maxMarks: number
  byType: Partial<Record<QuestionType, { earned: number; max: number }>>
}

/** Own-property lookup, so item ids such as `constructor` never read inherited Object members. */
export function getResponse(responses: Responses, itemId: string): Responses[string] | undefined {
  return Object.hasOwn(responses, itemId) ? responses[itemId] : undefined
}

type RawResponse = readonly string[] | string | undefined

export function normalizeResponse(item: QuestionItem, raw: RawResponse) {
  if ('maxWords' in item) {
    const text = typeof raw === 'string' && raw.trim() ? raw : ''
    return { selected: text ? [text] : [], overLimit: countCompletionWords(text) > item.maxWords }
  }

  const valid = new Set(item.options.map((option) => option.id))
  const options = typeof raw === 'string' ? [] : raw
  const selected = [...new Set(options)].filter((id) => valid.has(id))
  return { selected, overLimit: selected.length > item.numbers.length }
}

export function scoreItem(item: QuestionItem, type: QuestionType, raw: RawResponse): ItemResult {
  const { selected, overLimit } = normalizeResponse(item, raw)
  const maxMarks = item.numbers.length
  const completion = 'maxWords' in item
  const correct = completion ? item.answer.map(normalizeCompletionAnswer) : item.answer
  const earnedMarks = overLimit
    ? 0
    : selected.filter((value) => correct.includes(completion ? normalizeCompletionAnswer(value) : value)).length
  const missedAnswers = completion && earnedMarks > 0
    ? []
    : item.answer.filter((answer) => overLimit || !selected.includes(answer))
  const status: ItemStatus =
    selected.length === 0
      ? 'unanswered'
      : earnedMarks === maxMarks
        ? 'correct'
        : earnedMarks > 0
          ? 'partial'
          : 'incorrect'

  return {
    itemId: item.id,
    type,
    numbers: item.numbers,
    maxMarks,
    earnedMarks,
    selected,
    missedAnswers,
    overLimit,
    status,
  }
}

export function scoreSet(set: PracticeSet, responses: Responses): SetResult {
  const items = set.questionGroups.flatMap((group) =>
    group.items.map((item) => scoreItem(item, group.type, getResponse(responses, item.id))),
  )
  const byType: SetResult['byType'] = {}
  for (const result of items) {
    const entry = (byType[result.type] ??= { earned: 0, max: 0 })
    entry.earned += result.earnedMarks
    entry.max += result.maxMarks
  }
  return {
    items,
    earnedMarks: items.reduce((sum, result) => sum + result.earnedMarks, 0),
    maxMarks: items.reduce((sum, result) => sum + result.maxMarks, 0),
    byType,
  }
}

/** Counts answered question numbers, so a Choose TWO item with one selection is 1 of 2. */
export function countAnswered(set: PracticeSet, responses: Responses) {
  let answered = 0
  let total = 0
  for (const group of set.questionGroups) {
    for (const item of group.items) {
      const { selected } = normalizeResponse(item, getResponse(responses, item.id))
      answered += Math.min(selected.length, item.numbers.length)
      total += item.numbers.length
    }
  }
  return { answered, total }
}

export function formatNumbers(numbers: readonly number[]): string {
  if (numbers.length === 1) return `Question ${numbers[0]}`
  return `Questions ${numbers[0]}–${numbers[numbers.length - 1]}`
}
