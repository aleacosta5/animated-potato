import { z } from 'zod'
import { normalizeText } from './textMatching'

const slug = z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'Use lowercase letters, digits and hyphens')
const text = z.string().trim().min(1)
const question = text.refine((value) => value.endsWith('?'), 'Questions end with a question mark')
const questions = z.array(question).min(4).max(6)

const common = {
  id: slug,
  version: z.number().int().positive(),
  skill: z.literal('speaking'),
  module: z.literal('general-training'),
  title: text,
}

export const speakingTopicSchema = z.discriminatedUnion('part', [
  z.object({ ...common, part: z.literal(1), questions }).strict(),
  z
    .object({
      ...common,
      // A Part 2 cue card. Its Part 3 questions discuss the same theme in more abstract terms.
      part: z.literal(2),
      cueCard: z
        .object({
          task: text.refine((value) => value.startsWith('Describe '), 'Cue cards start with "Describe"'),
          bullets: z.array(text).length(3),
          finalPrompt: text.refine((value) => value.startsWith('and explain '), 'End with "and explain ..."'),
        })
        .strict(),
      discussion: questions,
    })
    .strict(),
])

export type SpeakingTopic = z.infer<typeof speakingTopicSchema>

export const speakingTimings = { preparationSeconds: 60, talkSeconds: 120 } as const

/** Checks rules the schema cannot express. Returns readable problems, or none. */
export function validateSpeakingLibrary(topics: SpeakingTopic[]): string[] {
  const problems: string[] = []
  const seenIds = new Set<string>()
  const seenQuestions = new Map<string, string>()

  for (const topic of topics) {
    if (seenIds.has(topic.id)) problems.push(`duplicate speaking topic id "${topic.id}"`)
    seenIds.add(topic.id)

    const all = topic.part === 1 ? topic.questions : topic.discussion
    for (const value of all) {
      const key = normalizeText(value).toLowerCase()
      const owner = seenQuestions.get(key)
      if (owner) problems.push(`${topic.id}: repeats a question from "${owner}": "${value}"`)
      else seenQuestions.set(key, topic.id)
    }
  }
  return problems
}

const modules = import.meta.glob('./speaking/*.json', { eager: true, import: 'default' })

function load(): SpeakingTopic[] {
  return Object.keys(modules)
    .sort()
    .map((path) => {
      const parsed = speakingTopicSchema.safeParse(modules[path])
      if (!parsed.success) throw new Error(`Invalid speaking topic ${path}: ${parsed.error.message}`)
      return parsed.data
    })
    .sort((a, b) => a.part - b.part || a.title.localeCompare(b.title))
}

export const speakingTopics: SpeakingTopic[] = load()

export function findSpeakingTopic(id: string): SpeakingTopic | undefined {
  return speakingTopics.find((topic) => topic.id === id)
}
