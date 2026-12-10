import { describe, expect, it } from 'vitest'
import { parseHash } from './router'

describe('parseHash', () => {
  it('routes to attempt history', () => {
    expect(parseHash('#/history')).toEqual({ name: 'history' })
  })

  it('decodes practice set ids', () => {
    expect(parseHash('#/practice/a%20b')).toEqual({ name: 'practice', setId: 'a b' })
  })

  it.each(['#/practice/%', '#/practice/%E0%A4'])('treats malformed encoding in %s as not found', (hash) => {
    expect(parseHash(hash)).toEqual({ name: 'not-found' })
  })

  it('routes to the writing list and decodes writing task ids', () => {
    expect(parseHash('#/writing')).toEqual({ name: 'writing' })
    expect(parseHash('#/writing/a%20b')).toEqual({ name: 'writing-task', taskId: 'a b' })
    expect(parseHash('#/writing/%E0%A4')).toEqual({ name: 'not-found' })
  })
})
