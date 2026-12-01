import { z } from 'zod'

const slug = z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'Use lowercase letters, digits and hyphens')
const optionId = z.string().regex(/^[A-Z]$/, 'Option ids are single capital letters')

const optionSchema = z.object({
  id: optionId,
  text: z.string().min(1),
})

const evidenceSchema = z.object({
  paragraphId: slug,
  quote: z.string().min(1),
  // For multi-answer items, the correct option this quote supports.
  supports: optionId.optional(),
})

// One item covers one or more question numbers. A "Choose TWO" item covers two
// numbers and is worth one mark per correct option.
const itemSchema = z.object({
  id: slug,
  numbers: z.array(z.number().int().positive()).min(1),
  prompt: z.string().min(1),
  options: z.array(optionSchema).min(2),
  answer: z.array(optionId).min(1),
  explanation: z.string().min(1),
  evidence: z.array(evidenceSchema).min(1),
})

export const questionTypes = ['single-choice', 'multi-choice'] as const

const questionGroupSchema = z.object({
  id: slug,
  type: z.enum(questionTypes),
  instructions: z.string().min(1),
  items: z.array(itemSchema).min(1),
})

const paragraphSchema = z.object({
  id: slug,
  text: z.string().min(1),
})

const passageSchema = z.object({
  id: slug,
  title: z.string().min(1),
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
  title: z.string().min(1),
  topic: z.string().min(1),
  context: z.string().min(1),
  estimatedMinutes: z.number().int().positive(),
  summary: z.string().min(1),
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
