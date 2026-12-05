import { z } from 'zod'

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

// One item covers one or more question numbers. A "Choose TWO" item covers two
// numbers and is worth one mark per correct option.
const itemSchema = z.object({
  id: slug,
  numbers: z.array(z.number().int().positive()).min(1),
  prompt: text,
  options: z.array(optionSchema).min(2),
  answer: z.array(optionId).min(1),
  explanation: text,
  evidence: z.array(evidenceSchema).min(1),
})

export const questionTypes = ['single-choice', 'multi-choice'] as const

const questionGroupSchema = z.object({
  id: slug,
  type: z.enum(questionTypes),
  instructions: text,
  items: z.array(itemSchema).min(1),
})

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
export type QuestionItem = z.infer<typeof itemSchema>
export type QuestionType = (typeof questionTypes)[number]
export type Passage = z.infer<typeof passageSchema>

/** Selected option ids keyed by item id. */
export type Responses = Record<string, string[]>

export const questionTypeLabels: Record<QuestionType, string> = {
  'single-choice': 'Multiple choice',
  'multi-choice': 'Choose more than one',
}
