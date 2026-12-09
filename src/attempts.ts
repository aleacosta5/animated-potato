import { z } from 'zod'

const itemId = z.string().regex(/^[a-z0-9][a-z0-9-]*$/)
const responseOption = z.string().regex(/^[A-Z]$/)

export const attemptSchema = z
  .object({
    id: z.string().uuid(),
    setId: itemId,
    setTitle: z.string().trim().min(1),
    setVersion: z.number().int().positive(),
    section: z.number().int().min(1).max(3),
    completedAt: z.string().datetime(),
    earnedMarks: z.number().int().nonnegative(),
    maxMarks: z.number().int().positive(),
    responses: z.record(itemId, z.array(responseOption)),
  })
  .strict()
  .refine((attempt) => attempt.earnedMarks <= attempt.maxMarks)

export const attemptArchiveSchema = z
  .object({
    format: z.literal('ielts-gt-reading-attempts'),
    version: z.literal(1),
    attempts: z.array(attemptSchema),
  })
  .strict()

export type Attempt = z.infer<typeof attemptSchema>
export type AttemptArchive = z.infer<typeof attemptArchiveSchema>

export const attemptStoragePrefix = 'ielts-gt-reading-attempt:'

function archive(attempts: Attempt[]): AttemptArchive {
  return attemptArchiveSchema.parse({
    format: 'ielts-gt-reading-attempts',
    version: 1,
    attempts: sortAttempts(attempts),
  })
}

export function sortAttempts(attempts: Attempt[]): Attempt[] {
  return [...attempts].sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt))
}

export function readAttempts(): Attempt[] {
  const storage = window.localStorage
  const keys = Object.keys(storage).filter((key) => key.startsWith(attemptStoragePrefix))
  const attempts = keys.flatMap((key) => {
    const saved = storage.getItem(key)
    if (saved === null) return []

    let parsed: unknown
    try {
      parsed = JSON.parse(saved)
    } catch {
      throw new Error('Saved attempt history is not valid JSON. Clear it before importing a backup.')
    }
    const result = attemptSchema.safeParse(parsed)
    if (!result.success) throw new Error('Saved attempt history is invalid. Clear it before importing a backup.')
    return [result.data]
  })
  return sortAttempts(attempts)
}

export function writeAttempts(attempts: Attempt[]): void {
  for (const attempt of attempts) {
    const validated = attemptSchema.parse(attempt)
    window.localStorage.setItem(`${attemptStoragePrefix}${validated.id}`, JSON.stringify(validated))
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
    if (key.startsWith(attemptStoragePrefix)) storage.removeItem(key)
  }
}
