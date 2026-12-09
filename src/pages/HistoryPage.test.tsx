import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { readAttempts, serializeAttemptArchive, type Attempt } from '../attempts'
import { HistoryPage } from './HistoryPage'

const attempt: Attempt = {
  id: '00000000-0000-4000-8000-000000000001',
  setId: 'community-centre-notices',
  setTitle: 'Community Centre Notices',
  setVersion: 1,
  section: 1,
  completedAt: '2026-12-01T10:00:00.000Z',
  earnedMarks: 6,
  maxMarks: 8,
  responses: { saturday: ['A'] },
}

beforeEach(() => {
  window.localStorage.clear()
})

describe('HistoryPage', () => {
  it('imports valid history and merges it with existing attempts', async () => {
    const user = userEvent.setup()
    render(<HistoryPage />)

    const file = new File([serializeAttemptArchive([attempt])], 'history.json', { type: 'application/json' })
    await user.upload(screen.getByLabelText('Import history file'), file)

    expect(await screen.findByRole('status')).toHaveTextContent('Imported 1 new attempt')
    expect(screen.getByRole('heading', { name: 'Community Centre Notices' })).toBeInTheDocument()
    expect(readAttempts()).toEqual([attempt])
  })

  it('rejects invalid files without replacing saved attempts', async () => {
    const user = userEvent.setup()
    window.localStorage.setItem(
      'ielts-gt-reading-attempts',
      serializeAttemptArchive([attempt]),
    )
    render(<HistoryPage />)

    const file = new File(['{"version":2}'], 'invalid.json', { type: 'application/json' })
    await user.upload(screen.getByLabelText('Import history file'), file)

    expect(await screen.findByRole('alert')).toHaveTextContent('not a valid IELTS reading history export')
    expect(readAttempts()).toEqual([attempt])
  })

  it('clears history only after confirmation', async () => {
    const user = userEvent.setup()
    window.localStorage.setItem('ielts-gt-reading-attempts', serializeAttemptArchive([attempt]))
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(<HistoryPage />)

    await user.click(screen.getByRole('button', { name: 'Clear history' }))
    expect(readAttempts()).toEqual([attempt])

    vi.mocked(window.confirm).mockReturnValue(true)
    await user.click(screen.getByRole('button', { name: 'Clear history' }))
    expect(readAttempts()).toEqual([])
  })
})
