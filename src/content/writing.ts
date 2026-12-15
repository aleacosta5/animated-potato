import { z } from 'zod'
import { normalizeText } from './textMatching'

const slug = z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'Use lowercase letters, digits and hyphens')
const text = z.string().trim().min(1)

export const criteria = ['task', 'coherence', 'lexical', 'grammar'] as const
export type Criterion = (typeof criteria)[number]

const common = {
  id: slug,
  version: z.number().int().positive(),
  skill: z.literal('writing'),
  module: z.literal('general-training'),
  title: text,
  modelAnswer: z.array(text).min(1),
  notes: z.array(z.object({ criterion: z.enum(criteria), text }).strict()).min(1),
  usefulLanguage: z.array(text).min(1),
}

export const writingTaskSchema = z.discriminatedUnion('task', [
  z
    .object({
      ...common,
      task: z.literal(1),
      type: z.enum(['formal-letter', 'semi-formal-letter', 'informal-letter']),
      // Task 1 prompts give a situation and three points the letter must cover.
      prompt: z.object({ situation: text, instruction: text, bullets: z.array(text).length(3) }).strict(),
    })
    .strict(),
  z
    .object({
      ...common,
      task: z.literal(2),
      type: z.enum(['opinion', 'discussion', 'problem-solution', 'advantages-disadvantages', 'two-part-question']),
      prompt: z.object({ statement: text, question: text }).strict(),
    })
    .strict(),
])

export type WritingTask = z.infer<typeof writingTaskSchema>

export const writingTypeLabels: Record<WritingTask['type'], string> = {
  'formal-letter': 'Formal letter',
  'semi-formal-letter': 'Semi-formal letter',
  'informal-letter': 'Informal letter',
  opinion: 'Opinion essay',
  discussion: 'Discussion essay',
  'problem-solution': 'Problem and solution essay',
  'advantages-disadvantages': 'Advantages and disadvantages essay',
  'two-part-question': 'Two-part question essay',
}

export const taskRequirements = {
  1: { minWords: 150, minutes: 20 },
  2: { minWords: 250, minutes: 40 },
} as const

// The public IELTS writing criteria use "Task Achievement" for Task 1 and "Task Response" for Task 2.
export function criterionLabel(criterion: Criterion, task: 1 | 2): string {
  return {
    task: task === 1 ? 'Task achievement' : 'Task response',
    coherence: 'Coherence and cohesion',
    lexical: 'Lexical resource',
    grammar: 'Grammatical range and accuracy',
  }[criterion]
}

export function countWords(paragraphs: readonly string[]): number {
  return paragraphs.reduce((total, paragraph) => total + (paragraph.trim().match(/\S+/g)?.length ?? 0), 0)
}

/** Checks rules the schema cannot express. Returns readable problems, or none. */
export function validateWritingTask(task: WritingTask): string[] {
  const problems: string[] = []
  const report = (message: string) => problems.push(`${task.id}: ${message}`)

  const { minWords } = taskRequirements[task.task]
  const words = countWords(task.modelAnswer)
  if (words < minWords) report(`model answer has ${words} words; Task ${task.task} needs at least ${minWords}`)

  for (const criterion of criteria) {
    const count = task.notes.filter((note) => note.criterion === criterion).length
    if (count !== 1) report(`needs exactly one note for criterion "${criterion}", found ${count}`)
  }

  const answer = normalizeText(task.modelAnswer.join(' ')).toLowerCase()
  for (const phrase of task.usefulLanguage) {
    if (!answer.includes(normalizeText(phrase).toLowerCase())) report(`useful phrase not in model answer: "${phrase}"`)
  }
  return problems
}

export function validateWritingLibrary(tasks: WritingTask[]): string[] {
  const seen = new Set<string>()
  const duplicates = tasks.filter(({ id }) => seen.has(id) || !seen.add(id)).map(({ id }) => `duplicate writing task id "${id}"`)
  return [...duplicates, ...tasks.flatMap(validateWritingTask)]
}

const modules = import.meta.glob('./writing/*.json', { eager: true, import: 'default' })

function load(): WritingTask[] {
  return Object.keys(modules)
    .sort()
    .map((path) => {
      const parsed = writingTaskSchema.safeParse(modules[path])
      if (!parsed.success) throw new Error(`Invalid writing task ${path}: ${parsed.error.message}`)
      return parsed.data
    })
    .sort((a, b) => a.task - b.task || a.title.localeCompare(b.title))
}

export const writingTasks: WritingTask[] = load()

export function findWritingTask(id: string): WritingTask | undefined {
  return writingTasks.find((task) => task.id === id)
}
