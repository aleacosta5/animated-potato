import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  parseAttemptArchive,
  readAttempts,
  saveAttempt,
  serializeAttemptArchive,
  writeAttempts,
  type Attempt,
} from '../attempts'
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
    writeAttempts([attempt])
    render(<HistoryPage />)

    const file = new File(['{"version":2}'], 'invalid.json', { type: 'application/json' })
    await user.upload(screen.getByLabelText('Import history file'), file)

    expect(await screen.findByRole('alert')).toHaveTextContent('not a valid IELTS reading history export')
    expect(readAttempts()).toEqual([attempt])
  })

  it('clears history only after confirmation', async () => {
    const user = userEvent.setup()
    writeAttempts([attempt])
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(<HistoryPage />)

    await user.click(screen.getByRole('button', { name: 'Clear history' }))
    expect(readAttempts()).toEqual([attempt])

    vi.mocked(window.confirm).mockReturnValue(true)
    await user.click(screen.getByRole('button', { name: 'Clear history' }))
    expect(readAttempts()).toEqual([])
  })

  it('refreshes the visible list when another tab saves an attempt', () => {
    writeAttempts([attempt])
    render(<HistoryPage />)
    expect(screen.getAllByRole('listitem')).toHaveLength(1)

    saveAttempt({ ...attempt, id: '00000000-0000-4000-8000-000000000002', completedAt: '2026-12-02T10:00:00Z' })
    act(() => window.dispatchEvent(new Event('storage')))

    expect(screen.getAllByRole('listitem')).toHaveLength(2)
  })

  it('exports the latest storage contents rather than the page’s initial snapshot', async () => {
    const user = userEvent.setup()
    writeAttempts([attempt])
    render(<HistoryPage />)
    saveAttempt({ ...attempt, id: '00000000-0000-4000-8000-000000000002', completedAt: '2026-12-02T10:00:00Z' })

    let exportedBlob: Blob | undefined
    const createObjectURL = Object.getOwnPropertyDescriptor(URL, 'createObjectURL')
    const revokeObjectURL = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL')
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: (blob: Blob) => {
        exportedBlob = blob
        return 'blob:history-export'
      },
    })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: () => {} })

    try {
      await user.click(screen.getByRole('button', { name: 'Export history' }))
      expect(await screen.findByRole('status')).toHaveTextContent('Exported 2 attempts')
      expect(
        parseAttemptArchive(await exportedBlob!.text()).map(({ id }) => id),
      ).toEqual(['00000000-0000-4000-8000-000000000002', attempt.id])
      await new Promise((resolve) => window.setTimeout(resolve, 1))
    } finally {
      click.mockRestore()
      if (createObjectURL) Object.defineProperty(URL, 'createObjectURL', createObjectURL)
      else Reflect.deleteProperty(URL, 'createObjectURL')
      if (revokeObjectURL) Object.defineProperty(URL, 'revokeObjectURL', revokeObjectURL)
      else Reflect.deleteProperty(URL, 'revokeObjectURL')
    }
  })
})
