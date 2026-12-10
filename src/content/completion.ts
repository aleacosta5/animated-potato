export const maxCompletionLength = 200

export function normalizeCompletionAnswer(answer: string): string {
  return answer.trim().replace(/\s+/g, ' ').toLowerCase()
}

export function countCompletionWords(answer: string): number {
  const trimmed = answer.trim()
  return trimmed ? trimmed.split(/\s+/).length : 0
}
