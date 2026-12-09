import { beforeEach, describe, expect, it } from 'vitest'
import {
  mergeAttempts,
  parseAttemptArchive,
  readAttempts,
  saveAttempt,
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

  it('exports and validates a versioned archive', () => {
    const archive = serializeAttemptArchive([first])

    expect(parseAttemptArchive(archive)).toEqual([first])
    expect(() => parseAttemptArchive('{')).toThrow('not valid JSON')
    expect(() => parseAttemptArchive(JSON.stringify({ version: 2, attempts: [] }))).toThrow(
      'not a valid IELTS reading history export',
    )
  })

  it('merges by ID without replacing existing attempts', () => {
    const duplicateWithChangedScore = { ...first, earnedMarks: 0 }

    expect(mergeAttempts([first], [duplicateWithChangedScore, second])).toEqual([second, first])
  })

  it('reports invalid saved data instead of treating it as an empty history', () => {
    window.localStorage.setItem(
      'ielts-gt-reading-attempts',
      JSON.stringify({ format: 'wrong', version: 1, attempts: [] }),
    )

    expect(() => readAttempts()).toThrow('Saved attempt history is invalid')
  })
})
