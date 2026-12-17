import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearAttempts,
  parseAttemptArchive,
  readAttempts,
  saveAttempt,
  serializeAttemptArchive,
  writeAttempts,
  type Attempt,
} from '../attempts'
import { hrefs } from '../router'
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
  const summaryName = 'Reading accuracy by question type'
  const emptyMessage = /No saved attempts/

  it('reports a storage read failure without claiming history is empty', () => {
    writeAttempts([attempt])
    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Storage is unavailable', 'SecurityError')
    })
    try {
      render(<HistoryPage />)
    } finally {
      getItem.mockRestore()
    }

    expect(screen.getByRole('alert')).toHaveTextContent('Storage is unavailable')
    expect(screen.queryByText(emptyMessage)).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: summaryName })).not.toBeInTheDocument()
  })

  it('keeps the empty message when an invalid import leaves readable storage empty', async () => {
    const user = userEvent.setup()
    render(<HistoryPage />)

    const file = new File(['{"version":2}'], 'invalid.json', { type: 'application/json' })
    await user.upload(screen.getByLabelText('Import history file'), file)

    expect(await screen.findByRole('alert')).toHaveTextContent('not a valid IELTS reading history export')
    expect(screen.getAllByText(emptyMessage)).toHaveLength(1)
  })

  it('refreshes performance on import, cross-tab save and clear', async () => {
    const user = userEvent.setup()
    const compatible = {
      ...attempt,
      earnedMarks: 1,
      responses: { 'q7-8-true-statements': ['B'] },
    }
    const retry = {
      ...compatible,
      id: '00000000-0000-4000-8000-000000000002',
      completedAt: '2026-12-02T10:00:00Z',
      earnedMarks: 2,
      responses: { 'q7-8-true-statements': ['B', 'C'] },
    }
    render(<HistoryPage />)
    expect(screen.queryByRole('region', { name: summaryName })).not.toBeInTheDocument()
    expect(screen.getAllByText(emptyMessage)).toHaveLength(1)

    const backup = new File([serializeAttemptArchive([compatible])], 'history.json', { type: 'application/json' })
    await user.upload(screen.getByLabelText('Import history file'), backup)
    const summary = within(await screen.findByRole('region', { name: summaryName }))
    expect(screen.queryByText(emptyMessage)).not.toBeInTheDocument()
    const row = summary.getByRole('row', { name: /Choose more than one/ })
    const [firstCell, retryCell] = within(row).getAllByRole('cell')
    expect(firstCell).toHaveTextContent('50% (1 / 2 marks)')
    expect(within(firstCell).getByText('1 attempt')).toBeInTheDocument()
    expect(retryCell).toHaveTextContent('No data')
    expect(summary.getByRole('columnheader', { name: 'First attempts' })).toBeInTheDocument()
    expect(summary.getByRole('columnheader', { name: 'Retries' })).toBeInTheDocument()

    saveAttempt(retry)
    act(() => window.dispatchEvent(new Event('storage')))
    await waitFor(() => expect(retryCell).toHaveTextContent('100% (2 / 2 marks)'))
    expect(within(retryCell).getByText('1 attempt')).toBeInTheDocument()

    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    try {
      await user.click(screen.getByRole('button', { name: 'Clear history' }))
      expect(screen.queryByRole('region', { name: summaryName })).not.toBeInTheDocument()
      expect(screen.getAllByText(emptyMessage)).toHaveLength(1)
    } finally {
      confirm.mockRestore()
    }
  })

  it('shows when only saved totals are available, without reporting zero accuracy', () => {
    writeAttempts([attempt])
    render(<HistoryPage />)

    const summary = within(screen.getByRole('region', { name: summaryName }))
    expect(summary.getByText(/Question details unavailable: 1 first attempt, 0 retries\./)).toBeInTheDocument()
    expect(summary.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.getByText('6 / 8')).toBeInTheDocument()
  })

  it('restores heading focus when another tab clears the focused review link', async () => {
    writeAttempts([attempt])
    render(<HistoryPage />)
    screen.getByRole('link', { name: /Review Community Centre Notices/ }).focus()
    clearAttempts()
    act(() => window.dispatchEvent(new Event('storage')))
    await screen.findByText(/No saved attempts yet/)
    expect(screen.getByRole('heading', { name: 'Attempt history' })).toHaveFocus()
  })

  it('links each saved attempt to its review page', () => {
    writeAttempts([attempt])
    render(<HistoryPage />)

    const link = screen.getByRole('link', { name: /Review Community Centre Notices/ })
    expect(link).toHaveAttribute('href', hrefs.historyAttempt(attempt.id))
  })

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
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Import history file')).toBeEnabled()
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

  it('refreshes the visible list when another tab saves an attempt', async () => {
    writeAttempts([attempt])
    render(<HistoryPage />)
    expect(screen.getAllByRole('listitem')).toHaveLength(1)

    saveAttempt({ ...attempt, id: '00000000-0000-4000-8000-000000000002', completedAt: '2026-12-02T10:00:00Z' })
    act(() => window.dispatchEvent(new Event('storage')))

    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(2))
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

  it('coalesces a burst of cross-tab storage events into one history read', async () => {
    writeAttempts([attempt])
    const getItem = vi.spyOn(Storage.prototype, 'getItem')
    render(<HistoryPage />)
    getItem.mockClear()

    act(() => {
      for (let index = 0; index < 12; index += 1) window.dispatchEvent(new Event('storage'))
    })
    expect(getItem).not.toHaveBeenCalled()
    await screen.findByRole('heading', { name: 'Community Centre Notices' })
    await new Promise((resolve) => window.setTimeout(resolve, 75))

    expect(getItem).toHaveBeenCalledTimes(1)
  })

  it('accepts a valid backup larger than 5 MiB', async () => {
    const user = userEvent.setup()
    render(<HistoryPage />)
    const padded = `${serializeAttemptArchive([attempt])}${' '.repeat(5 * 1024 * 1024)}`
    const file = new File([padded], 'large-valid-history.json', { type: 'application/json' })
    expect(file.size).toBeGreaterThan(5 * 1024 * 1024)

    await user.upload(screen.getByLabelText('Import history file'), file)

    expect(await screen.findByRole('status')).toHaveTextContent('Imported 1 new attempt')
    expect(readAttempts()).toEqual([attempt])
  })

  it('rejects import files larger than 10 MiB', async () => {
    const user = userEvent.setup()
    render(<HistoryPage />)
    const file = new File(['{}', ' '.repeat(10 * 1024 * 1024)], 'too-large.json', {
      type: 'application/json',
    })

    await user.upload(screen.getByLabelText('Import history file'), file)

    expect(await screen.findByRole('alert')).toHaveTextContent('no larger than 10 MB')
    expect(readAttempts()).toEqual([])
  })

  it('prevents clearing history while an import file is still being read', async () => {
    const user = userEvent.setup()
    writeAttempts([attempt])
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    let finishRead!: (contents: string) => void
    const text = vi.spyOn(File.prototype, 'text').mockImplementation(
      () => new Promise((resolve) => {
        finishRead = resolve
      }),
    )
    render(<HistoryPage />)

    try {
      const incoming = {
        ...attempt,
        id: '00000000-0000-4000-8000-000000000002',
        completedAt: '2026-12-02T10:00:00Z',
      }
      const file = new File([serializeAttemptArchive([incoming])], 'history.json', { type: 'application/json' })
      await user.upload(screen.getByLabelText('Import history file'), file)

      expect(await screen.findByRole('status')).toHaveTextContent('Importing')
      const clearButton = screen.getByRole('button', { name: 'Clear history' })
      expect(clearButton).toBeDisabled()
      finishRead(serializeAttemptArchive([incoming]))
      expect(await screen.findByRole('status')).toHaveTextContent('Imported 1 new attempt')

      await user.click(clearButton)
      expect(readAttempts()).toEqual([])
    } finally {
      text.mockRestore()
    }
  })

  it('does not resume an abandoned import after returning to History and clearing attempts', async () => {
    const user = userEvent.setup()
    writeAttempts([attempt])
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    const incoming = {
      ...attempt,
      id: '00000000-0000-4000-8000-000000000002',
    }
    let finishRead!: (contents: string) => void
    const file = new File([serializeAttemptArchive([incoming])], 'history.json', { type: 'application/json' })
    const text = vi.spyOn(file, 'text').mockImplementation(
      () => new Promise((resolve) => {
        finishRead = resolve
      }),
    )
    const page = render(<HistoryPage />)

    try {
      await user.upload(screen.getByLabelText('Import history file'), file)
      expect(screen.getByRole('status')).toHaveTextContent('Importing')
      page.unmount()
      render(<HistoryPage />)
      await user.click(screen.getByRole('button', { name: 'Clear history' }))
      expect(readAttempts()).toEqual([])

      await act(async () => finishRead(serializeAttemptArchive([incoming])))

      expect(readAttempts()).toEqual([])
      expect(screen.getByRole('status')).toHaveTextContent('All saved attempts were deleted')
    } finally {
      text.mockRestore()
      confirm.mockRestore()
    }
  })

  it('refreshes visible attempts after a partial import fails from a storage quota error', async () => {
    const user = userEvent.setup()
    render(<HistoryPage />)
    const partial = { ...attempt, id: '00000000-0000-4000-8000-000000000002', completedAt: '2026-12-02T10:00:00Z' }
    const originalSetItem = Storage.prototype.setItem
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
      this: Storage,
      key: string,
      value: string,
    ) {
      if (key.endsWith(attempt.id)) {
        throw new DOMException('Quota exceeded', 'QuotaExceededError')
      }
      originalSetItem.call(this, key, value)
    })

    try {
      const file = new File([serializeAttemptArchive([attempt, partial])], 'history.json', { type: 'application/json' })
      await user.upload(screen.getByLabelText('Import history file'), file)

      expect(await screen.findByRole('alert')).toHaveTextContent('Quota exceeded')
      expect(screen.queryByRole('status')).not.toBeInTheDocument()
      expect(screen.getByLabelText('Import history file')).toBeEnabled()
      expect(readAttempts()).toEqual([partial])
      expect(screen.getByRole('heading', { name: 'Community Centre Notices' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Export history' })).toBeEnabled()
    } finally {
      setItem.mockRestore()
    }
  })
})
