import { z } from 'zod'
import { maxCompletionLength } from './completion'

const slug = z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'Use lowercase letters, digits and hyphens')
// Rejects whitespace-only text, which would otherwise match any passage as evidence.
const text = z.string().trim().min(1)
const optionId = z.string().regex(/^[A-Z]$/, 'Option ids are single capital letters')

const optionSchema = z.object({
  id: optionId,
  text,
})

const evidenceSchema = z.object({
  paragraphId: slug,
  quote: text,
  // For multi-answer items, the correct option this quote supports.
  supports: optionId.optional(),
})

const questionNumber = z.number().int().positive()
const itemFields = z.object({
  id: slug,
  prompt: text,
  explanation: text,
  evidence: z.array(evidenceSchema).min(1),
})

const choiceItemSchema = itemFields.extend({
  numbers: z.array(questionNumber).min(1),
  options: z.array(optionSchema).min(2),
  answer: z.array(optionId).min(1),
})

const completionItemSchema = itemFields.extend({
  numbers: z.tuple([questionNumber]),
  maxWords: z.number().int().positive(),
  answer: z.array(text.max(maxCompletionLength)).min(1),
}).strict()

const groupFields = z.object({
  id: slug,
  instructions: text,
})
const choiceGroupFields = groupFields.extend({ items: z.array(choiceItemSchema).min(1) })

const questionGroupSchema = z.discriminatedUnion('type', [
  choiceGroupFields.extend({ type: z.enum(['single-choice', 'multi-choice']) }),
  choiceGroupFields.extend({ type: z.literal('true-false-not-given') }),
  groupFields.extend({
    type: z.literal('sentence-completion'),
    items: z.array(completionItemSchema).min(1),
  }),
])

const paragraphSchema = z.object({
  id: slug,
  text,
})

const passageSchema = z.object({
  id: slug,
  title: text,
  paragraphs: z.array(paragraphSchema).min(1),
})

// Listening will add an audio stimulus with transcript segments.
const stimulusSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('text'), passages: z.array(passageSchema).min(1) }),
])

export const practiceSetSchema = z.object({
  id: slug,
  version: z.number().int().positive(),
  skill: z.literal('reading'),
  module: z.literal('general-training'),
  section: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  title: text,
  topic: text,
  context: text,
  estimatedMinutes: z.number().int().positive(),
  summary: text,
  stimulus: stimulusSchema,
  questionGroups: z.array(questionGroupSchema).min(1),
})

export type PracticeSet = z.infer<typeof practiceSetSchema>
export type QuestionGroup = z.infer<typeof questionGroupSchema>
export type QuestionItem = QuestionGroup['items'][number]
export type QuestionType = QuestionGroup['type']
export type Passage = z.infer<typeof passageSchema>

/** Selected option ids or typed answers, keyed by item id. */
export type Responses = Record<string, string[] | string>

export const questionTypeLabels: Record<QuestionType, string> = {
  'single-choice': 'Multiple choice',
  'multi-choice': 'Choose more than one',
  'true-false-not-given': 'True / False / Not Given',
  'sentence-completion': 'Sentence completion',
}
