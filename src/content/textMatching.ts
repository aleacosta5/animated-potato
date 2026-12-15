function normalizeQuotes(text: string): string {
  return text.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"')
}

export function normalizeText(text: string): string {
  return normalizeQuotes(text).replace(/\s+/g, ' ').trim()
}

export function escapePattern(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export interface TextRange {
  start: number
  end: number
}

export function findQuoteRange(text: string, quote: string): TextRange | undefined {
  const literal = escapePattern(normalizeText(quote))
  if (!literal) return undefined

  // Quote substitutions preserve offsets; match whitespace runs without rewriting the passage.
  const match = new RegExp(literal.replaceAll(' ', '\\s+')).exec(normalizeQuotes(text))
  if (match) return { start: match.index, end: match.index + match[0].length }
}
