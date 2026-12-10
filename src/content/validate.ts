import { countCompletionWords, normalizeCompletionAnswer } from './completion'
import type { PracticeSet } from './schema'

/** Normalizes typographic quotes and whitespace so evidence can be matched reliably. */
export function normalizeText(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
}

function findDuplicates(values: string[]): string[] {
  const seen = new Set<string>()
  return [...new Set(values.filter((value) => seen.has(value) || !seen.add(value)))]
}

function hasAnswerPhrase(quote: string, answer: string): boolean {
  const escaped = normalizeCompletionAnswer(normalizeText(answer)).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(?:^|[^\\p{L}\\p{M}\\p{N}-])${escaped}(?![\\p{L}\\p{M}\\p{N}-])`, 'u').test(
    normalizeCompletionAnswer(normalizeText(quote)),
  )
}

/** Checks rules the schema cannot express. Returns readable problems, or none. */
export function validatePracticeSet(set: PracticeSet): string[] {
  const problems: string[] = []
  const report = (message: string) => problems.push(`${set.id}: ${message}`)

  const paragraphs = new Map(
    set.stimulus.passages.flatMap((passage) => passage.paragraphs.map((p) => [p.id, normalizeText(p.text)] as const)),
  )
  const items = set.questionGroups.flatMap((group) => group.items.map((item) => ({ group, item })))

  const idLists = {
    passage: set.stimulus.passages.map((p) => p.id),
    paragraph: set.stimulus.passages.flatMap((p) => p.paragraphs.map((paragraph) => paragraph.id)),
    group: set.questionGroups.map((g) => g.id),
    item: items.map(({ item }) => item.id),
  }
  for (const [kind, ids] of Object.entries(idLists)) {
    for (const duplicate of findDuplicates(ids)) report(`duplicate ${kind} id "${duplicate}"`)
  }

  const numbers = items.flatMap(({ item }) => item.numbers)
  if (numbers.some((number, index) => number !== index + 1)) {
    report(`question numbers must run 1..${numbers.length} in order, got ${numbers.join(', ')}`)
  }

  for (const { group, item } of items) {
    const where = `item "${item.id}"`
    if ('maxWords' in item) {
      for (const duplicate of findDuplicates(item.answer.map(normalizeCompletionAnswer))) {
        report(`${where} repeats answer "${duplicate}"`)
      }
      for (const answer of item.answer) {
        if (countCompletionWords(answer) > item.maxWords) report(`${where} answer "${answer}" exceeds the word limit`)
        if (!item.evidence.some(({ quote }) => hasAnswerPhrase(quote, answer))) {
          report(`${where} answer "${answer}" is not in the cited evidence`)
        }
      }
    } else {
      const optionIds = item.options.map((option) => option.id)
      if (optionIds.some((id, index) => id !== String.fromCharCode(65 + index))) {
        report(`${where} options must be lettered A, B, C... in order`)
      }
      for (const duplicate of findDuplicates(item.options.map((o) => normalizeText(o.text).toLowerCase()))) {
        report(`${where} repeats option text "${duplicate}"`)
      }
      for (const duplicate of findDuplicates(item.answer)) report(`${where} repeats answer "${duplicate}"`)
      for (const answer of item.answer) {
        if (!optionIds.includes(answer)) report(`${where} answer "${answer}" is not an option`)
      }
      if (item.answer.length !== item.numbers.length) {
        report(`${where} needs one answer per question number`)
      }

      if (group.type === 'multi-choice') {
        if (item.numbers.length < 2) report(`${where} multi-choice items cover at least two question numbers`)
        if (item.options.length < item.numbers.length + 2) {
          report(`${where} needs at least ${item.numbers.length + 2} options so the answer is not obvious`)
        }
        for (const answer of item.answer) {
          if (!item.evidence.some((evidence) => evidence.supports === answer)) {
            report(`${where} has no evidence supporting answer "${answer}"`)
          }
        }
      } else {
        if (item.numbers.length !== 1) report(`${where} ${group.type} items cover one question number`)
        if (group.type === 'true-false-not-given') {
          const labels = ['True', 'False', 'Not Given']
          if (item.options.length !== labels.length || labels.some((label, index) => item.options[index].text !== label)) {
            report(`${where} options must be True, False, Not Given, in that order`)
          }
        } else if (item.options.length < 3 || item.options.length > 4) {
          report(`${where} single-choice items need 3-4 options`)
        }
      }
    }

    for (const evidence of item.evidence) {
      const paragraph = paragraphs.get(evidence.paragraphId)
      if (paragraph === undefined) {
        report(`${where} evidence references unknown paragraph "${evidence.paragraphId}"`)
      } else if (!paragraph.includes(normalizeText(evidence.quote))) {
        report(`${where} evidence quote not found in "${evidence.paragraphId}": "${evidence.quote}"`)
      }
      if (evidence.supports !== undefined && ('maxWords' in item || !item.answer.includes(evidence.supports))) {
        report(`${where} evidence supports "${evidence.supports}", which is not a correct answer`)
      }
    }
  }

  // Guard against answer keys that can be guessed from a repeated letter.
  const singleAnswers = items.filter(({ group }) => group.type === 'single-choice').map(({ item }) => item.answer[0])
  if (singleAnswers.length >= 4) {
    const counts = new Map<string, number>()
    for (const answer of singleAnswers) counts.set(answer, (counts.get(answer) ?? 0) + 1)
    for (const [letter, count] of counts) {
      if (count > singleAnswers.length / 2) report(`answer "${letter}" is used for ${count} of ${singleAnswers.length} single-choice items`)
    }
  }

  return problems
}

export function validateLibrary(sets: PracticeSet[]): string[] {
  const duplicates = findDuplicates(sets.map((set) => set.id)).map((id) => `duplicate practice set id "${id}"`)
  return [...duplicates, ...sets.flatMap(validatePracticeSet)]
}
