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
export function getSelection(responses: Responses, itemId: string): string[] | undefined {
  return Object.hasOwn(responses, itemId) ? responses[itemId] : undefined
}

/**
 * Removes duplicates and ids that are not options for this item. Duplicates are
 * removed before the selection limit is checked.
 */
export function normalizeSelection(item: QuestionItem, raw: readonly string[] | undefined) {
  const valid = new Set(item.options.map((option) => option.id))
  const selected = [...new Set(raw ?? [])].filter((id) => valid.has(id))
  return { selected, overLimit: selected.length > item.numbers.length }
}

/** One mark per correct option in any order. Over-selection scores zero. */
export function scoreItem(item: QuestionItem, type: QuestionType, raw: readonly string[] | undefined): ItemResult {
  const { selected, overLimit } = normalizeSelection(item, raw)
  const maxMarks = item.numbers.length
  const earnedMarks = overLimit ? 0 : selected.filter((id) => item.answer.includes(id)).length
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
    missedAnswers: item.answer.filter((id) => overLimit || !selected.includes(id)),
    overLimit,
    status,
  }
}

export function scoreSet(set: PracticeSet, responses: Responses): SetResult {
  const items = set.questionGroups.flatMap((group) =>
    group.items.map((item) => scoreItem(item, group.type, getSelection(responses, item.id))),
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
      const { selected } = normalizeSelection(item, getSelection(responses, item.id))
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
