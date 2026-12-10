import { describe, expect, it } from 'vitest'
import { findPracticeSet, practiceSets } from '.'
import type { PracticeSet } from './schema'
import { practiceSetSchema } from './schema'
import { validateLibrary, validatePracticeSet } from './validate'

describe('reading content', () => {
  it('loads at least one practice set', () => {
    expect(practiceSets.length).toBeGreaterThan(0)
  })

  it('passes all content rules', () => {
    expect(validateLibrary(practiceSets)).toEqual([])
  })
})

describe('validatePracticeSet', () => {
  // A named fixture keeps these tests independent of library order; they rely on its shape (a Choose TWO group, several items).
  const base = findPracticeSet('community-centre-notices')!
  const clone = (): PracticeSet => structuredClone(base)

  it('reports evidence quotes that are not in the passage', () => {
    const set = clone()
    set.questionGroups[0].items[0].evidence[0].quote = 'not in the passage'
    expect(validatePracticeSet(set)).toEqual([expect.stringContaining('evidence quote not found')])
  })

  it('reports question numbers that skip or repeat', () => {
    const set = clone()
    set.questionGroups[0].items[1].numbers = [5]
    expect(validatePracticeSet(set)).toEqual([expect.stringContaining('question numbers must run')])
  })

  it('requires evidence for each correct option in a multi-answer item', () => {
    const set = clone()
    const item = set.questionGroups.find((group) => group.type === 'multi-choice')!.items[0]
    item.evidence = item.evidence.slice(0, 1)
    expect(validatePracticeSet(set)).toEqual([expect.stringContaining('no evidence supporting answer')])
  })

  it('reports answers that are not options', () => {
    const set = clone()
    set.questionGroups[0].items[0].answer = ['Z']
    expect(validatePracticeSet(set)).toEqual([expect.stringContaining('answer "Z" is not an option')])
  })

  it('rejects nonstandard choices for True/False/Not Given', () => {
    const set = structuredClone(findPracticeSet('tool-library-returns')!)
    const group = set.questionGroups.find((candidate) => candidate.type === 'true-false-not-given')!
    group.items[0].options[2].text = 'Unsure'
    expect(validatePracticeSet(set)).toEqual([expect.stringContaining('options must be True, False, Not Given')])
  })

  it('requires completion answers to fit the word limit and appear as words in the evidence', () => {
    const set = structuredClone(findPracticeSet('tool-library-returns')!)
    const group = set.questionGroups.find((candidate) => candidate.type === 'sentence-completion')!
    group.items[0].maxWords = 1
    group.items[0].answer.push('return')
    expect(validatePracticeSet(set)).toEqual([
      expect.stringContaining('answer "returns tray" exceeds the word limit'),
      expect.stringContaining('answer "return" is not in the cited evidence'),
    ])
  })
})

describe('practiceSetSchema', () => {
  it('rejects whitespace-only evidence quotes', () => {
    const set = structuredClone(findPracticeSet('community-centre-notices')!)
    set.questionGroups[0].items[0].evidence[0].quote = '   '
    expect(practiceSetSchema.safeParse(set).success).toBe(false)
  })
})
