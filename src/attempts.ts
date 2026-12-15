import { z } from 'zod'
import { maxCompletionLength } from './content/completion'

const itemId = z.string().regex(/^[a-z0-9][a-z0-9-]*$/)
const choiceResponse = z.array(z.string().regex(/^[A-Z]$/))
const typedResponse = z.string().max(maxCompletionLength).refine((response) => response.trim().length > 0)

const attemptFields = z
  .object({
    id: z.string().uuid(),
    setId: itemId,
    setTitle: z.string().trim().min(1),
    setVersion: z.number().int().positive(),
    section: z.number().int().min(1).max(3),
    completedAt: z.string().datetime(),
    earnedMarks: z.number().int().nonnegative(),
    maxMarks: z.number().int().positive(),
    responses: z.record(itemId, z.union([choiceResponse, typedResponse])),
  })
  .strict()

const validMarks = ({ earnedMarks, maxMarks }: { earnedMarks: number; maxMarks: number }) => earnedMarks <= maxMarks
export const attemptSchema = attemptFields.refine(validMarks)
const legacyAttemptSchema = attemptFields.extend({ responses: z.record(itemId, choiceResponse) }).refine(validMarks)

const legacyArchiveSchema = z
  .object({
    format: z.literal('ielts-gt-reading-attempts'),
    version: z.literal(1),
    attempts: z.array(legacyAttemptSchema),
  })
  .strict()

export const attemptArchiveSchema = z.discriminatedUnion('version', [
  legacyArchiveSchema,
  legacyArchiveSchema.extend({ version: z.literal(2), attempts: z.array(attemptSchema) }),
])

export type Attempt = z.infer<typeof attemptSchema>
export type AttemptArchive = z.infer<typeof attemptArchiveSchema>

export const attemptStoragePrefix = 'ielts-gt-reading-attempt:'
// An already-open tab running the old app must not see records it cannot parse.
const typedAttemptStoragePrefix = 'ielts-gt-reading-attempt-v2:'

function isAttemptKey(key: string): boolean {
  return key.startsWith(attemptStoragePrefix) || key.startsWith(typedAttemptStoragePrefix)
}

function hasTypedResponse(attempt: Attempt): boolean {
  return Object.values(attempt.responses).some((response) => typeof response === 'string')
}

function archive(attempts: Attempt[]): AttemptArchive {
  return attemptArchiveSchema.parse({
    format: 'ielts-gt-reading-attempts',
    version: attempts.some(hasTypedResponse) ? 2 : 1,
    attempts: sortAttempts(attempts),
  })
}

export function sortAttempts(attempts: Attempt[]): Attempt[] {
  return [...attempts].sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt))
}

function parseStoredAttempt(saved: string, typed: boolean): Attempt {
  let parsed: unknown
  try {
    parsed = JSON.parse(saved)
  } catch {
    throw new Error('Saved attempt history is not valid JSON. Clear it before importing a backup.')
  }
  const schema = typed ? attemptSchema : legacyAttemptSchema
  const result = schema.safeParse(parsed)
  if (!result.success) throw new Error('Saved attempt history is invalid. Clear it before importing a backup.')
  return result.data
}

export function readAttempts(): Attempt[] {
  const storage = window.localStorage
  const keys = Object.keys(storage).filter(isAttemptKey)
  const attempts = keys.flatMap((key) => {
    const saved = storage.getItem(key)
    if (saved === null) return []
    return [parseStoredAttempt(saved, key.startsWith(typedAttemptStoragePrefix))]
  })
  return sortAttempts(attempts)
}

export function findAttempt(id: string): Attempt | undefined {
  if (!attemptFields.shape.id.safeParse(id).success) return undefined
  const storage = window.localStorage
  const typed = storage.getItem(`${typedAttemptStoragePrefix}${id}`)
  const legacy = storage.getItem(`${attemptStoragePrefix}${id}`)
  if (typed !== null && legacy !== null) {
    throw new Error('Multiple saved attempts share this ID. Cannot identify which attempt to review.')
  }
  const saved = typed ?? legacy
  if (saved === null) return undefined
  const attempt = parseStoredAttempt(saved, typed !== null)
  if (attempt.id !== id) throw new Error('Saved attempt history is invalid. The attempt ID does not match.')
  return attempt
}

export function writeAttempts(attempts: Attempt[]): void {
  for (const attempt of attempts) {
    const validated = attemptSchema.parse(attempt)
    const prefix = hasTypedResponse(validated) ? typedAttemptStoragePrefix : attemptStoragePrefix
    window.localStorage.setItem(`${prefix}${validated.id}`, JSON.stringify(validated))
  }
}

export function saveAttempt(attempt: Attempt): void {
  writeAttempts([attempt])
}

export function mergeAttempts(existing: Attempt[], imported: Attempt[]): Attempt[] {
  const byId = new Map(existing.map((attempt) => [attempt.id, attempt]))
  for (const attempt of imported) {
    if (!byId.has(attempt.id)) byId.set(attempt.id, attempt)
  }
  return sortAttempts([...byId.values()])
}

export function parseAttemptArchive(source: string): Attempt[] {
  let parsed: unknown
  try {
    parsed = JSON.parse(source)
  } catch {
    throw new Error('The selected file is not valid JSON.')
  }

  const result = attemptArchiveSchema.safeParse(parsed)
  if (!result.success) throw new Error('The selected file is not a valid IELTS reading history export.')
  return sortAttempts(result.data.attempts)
}

export function serializeAttemptArchive(attempts: Attempt[]): string {
  return JSON.stringify(archive(attempts), null, 2)
}

export function getAttemptExport(): { attempts: Attempt[]; contents: string } {
  const attempts = readAttempts()
  return { attempts, contents: serializeAttemptArchive(attempts) }
}

export function clearAttempts(): void {
  const storage = window.localStorage
  for (const key of Object.keys(storage)) {
    if (isAttemptKey(key)) storage.removeItem(key)
  }
}
