import { beforeEach, describe, expect, it } from 'vitest'
import {
  attemptStoragePrefix,
  clearAttempts,
  findAttempt,
  getAttemptExport,
  mergeAttempts,
  parseAttemptArchive,
  readAttempts,
  saveAttempt,
  sortAttempts,
  serializeAttemptArchive,
  type Attempt,
} from './attempts'

const first: Attempt = {
  id: '00000000-0000-4000-8000-000000000001',
  setId: 'community-centre-notices',
  setTitle: 'Community Centre Notices',
  setVersion: 1,
  section: 1,
  completedAt: '2026-12-01T10:00:00.000Z',
  earnedMarks: 6,
  maxMarks: 8,
  responses: { saturday: ['A'], 'closing-time': ['B'] },
}

const second: Attempt = {
  ...first,
  id: '00000000-0000-4000-8000-000000000002',
  completedAt: '2026-12-02T10:00:00.000Z',
  earnedMarks: 8,
}

beforeEach(() => {
  window.localStorage.clear()
})

describe('attempt history', () => {
  it('saves attempts and returns them newest first', () => {
    saveAttempt(first)
    saveAttempt(second)

    expect(readAttempts().map(({ id }) => id)).toEqual([second.id, first.id])
  })

  it('stores each attempt independently so a concurrent save cannot replace another', () => {
    saveAttempt(first)
    saveAttempt(second)

    expect(Object.keys(window.localStorage)).toHaveLength(2)
    expect(readAttempts()).toHaveLength(2)
  })

  it('sorts timestamps by their instant, regardless of fractional precision', () => {
    const wholeSecond = { ...first, completedAt: '2026-12-01T10:00:00Z' }
    const fractionalSecond = { ...second, completedAt: '2026-12-01T10:00:00.500Z' }

    expect(sortAttempts([wholeSecond, fractionalSecond]).map(({ id }) => id)).toEqual([second.id, first.id])
  })

  it('exports a fresh storage snapshot rather than a stale in-memory list', () => {
    saveAttempt(first)
    const staleView = readAttempts()
    saveAttempt(second)

    expect(staleView).toEqual([first])
    expect(getAttemptExport().attempts).toEqual([second, first])
  })

  it('exports and validates a versioned archive', () => {
    const archive = serializeAttemptArchive([first])

    expect(JSON.parse(archive)).toHaveProperty('version', 1)
    expect(parseAttemptArchive(archive)).toEqual([first])
    expect(() => parseAttemptArchive('{')).toThrow('not valid JSON')
    expect(() => parseAttemptArchive(JSON.stringify({ version: 2, attempts: [] }))).toThrow(
      'not a valid IELTS reading history export',
    )
  })

  it('round-trips typed answers with older choice-only attempts', () => {
    const legacy = { format: 'ielts-gt-reading-attempts', version: 1, attempts: [first] }
    const [imported] = parseAttemptArchive(JSON.stringify(legacy))
    const typed: Attempt = { ...second, responses: { statement: ['C'], location: 'Side room' } }
    saveAttempt(imported)
    saveAttempt(typed)

    const exported = getAttemptExport()
    expect(exported.attempts).toEqual([typed, first])
    expect(JSON.parse(exported.contents)).toHaveProperty('version', 2)
    expect(parseAttemptArchive(exported.contents)).toEqual([typed, first])
    expect(() => parseAttemptArchive(JSON.stringify({ ...legacy, attempts: [typed] }))).toThrow(
      'not a valid IELTS reading history export',
    )
  })

  it('keeps choice-only history readable in a tab running the previous version', () => {
    const typed: Attempt = { ...second, responses: { location: 'Side room' } }
    saveAttempt(first)
    saveAttempt(typed)

    const oldTabRecords = Object.keys(window.localStorage)
      .filter((key) => key.startsWith(attemptStoragePrefix))
      .map((key) => JSON.parse(window.localStorage.getItem(key)!))
    expect(oldTabRecords).toEqual([first])
    expect(readAttempts()).toEqual([typed, first])
    clearAttempts()
    expect(window.localStorage).toHaveLength(0)
  })

  it.each([{ response: '   ' }, { response: 'x'.repeat(201) }, { response: ['side room'] }])(
    'rejects an invalid stored response $response',
    ({ response }) => {
      expect(() => saveAttempt({ ...first, responses: { location: response } })).toThrow()
      expect(readAttempts()).toEqual([])
    },
  )

  it('merges by ID without replacing existing attempts', () => {
    const duplicateWithChangedScore = { ...first, earnedMarks: 0 }

    expect(mergeAttempts([first], [duplicateWithChangedScore, second])).toEqual([second, first])
  })

  it('reports invalid saved data instead of treating it as an empty history', () => {
    window.localStorage.setItem(
      `${attemptStoragePrefix}${first.id}`,
      JSON.stringify({ ...first, maxMarks: 0 }),
    )

    expect(() => readAttempts()).toThrow('Saved attempt history is invalid')
  })

  it('does not open the wrong attempt when both storage versions contain the same ID', () => {
    saveAttempt(first)
    saveAttempt({ ...second, id: first.id, responses: { location: 'Side room' } })
    expect(() => findAttempt(first.id)).toThrow(/multiple saved attempts/i)
  })

  it('finds individual v1 and v2 attempts by ID and rejects invalid stored records', () => {
    const typed: Attempt = { ...second, responses: { location: 'Side room' } }
    saveAttempt(first)
    saveAttempt(typed)

    expect(findAttempt(first.id)).toEqual(first)
    expect(findAttempt(typed.id)).toEqual(typed)
    expect(findAttempt('00000000-0000-4000-8000-000000000099')).toBeUndefined()
    expect(findAttempt('not-a-uuid')).toBeUndefined()

    window.localStorage.setItem(`${attemptStoragePrefix}${first.id}`, '{')
    expect(() => findAttempt(first.id)).toThrow('not valid JSON')

    window.localStorage.setItem(
      `${attemptStoragePrefix}${first.id}`,
      JSON.stringify({ ...first, id: second.id }),
    )
    expect(() => findAttempt(first.id)).toThrow('Saved attempt history is invalid')
  })
})
