import { useEffect, useMemo, useRef, useState } from 'react'
import {
  clearAttempts,
  getAttemptExport,
  mergeAttempts,
  parseAttemptArchive,
  readAttempts,
  writeAttempts,
  type Attempt,
} from '../attempts'
import { practiceSets } from '../content'
import { questionTypeLabels, type QuestionType } from '../content/schema'
import { summarizeReadingPerformance, type QuestionTypePerformance } from '../readingPerformance'
import { hrefs } from '../router'
import { useHistoryRefresh } from './useHistoryRefresh'

const maxImportBytes = 10 * 1024 * 1024

function describeError(error: unknown): string {
  return error instanceof Error || error instanceof DOMException
    ? error.message
    : 'An unexpected storage error occurred.'
}

const questionTypes = Object.keys(questionTypeLabels) as QuestionType[]

function AccuracyCell({ stats }: { stats?: QuestionTypePerformance }) {
  if (!stats) return <td>No data</td>
  return (
    <td>
      {Math.round(100 * stats.earned / stats.possible)}% ({stats.earned} / {stats.possible} marks)
      <small>{stats.attempts} {stats.attempts === 1 ? 'attempt' : 'attempts'}</small>
    </td>
  )
}

function ReadingPerformance({ attempts }: { attempts: readonly Attempt[] }) {
  const { first, retry } = useMemo(() => summarizeReadingPerformance(attempts, practiceSets), [attempts])
  const types = questionTypes.filter((type) => first.byType[type] || retry.byType[type])

  return (
    <section aria-labelledby="reading-accuracy-heading">
      <h2 id="reading-accuracy-heading">Reading accuracy by question type</h2>
      {attempts.length === 0 ? (
        <p>No saved attempts to summarize.</p>
      ) : (
        <>
          <p className="format-note">
            First attempts are the earliest saved completion for each set version. Later completions are retries.
          </p>
          {(first.unavailable > 0 || retry.unavailable > 0) && (
            <p>
              Question details unavailable: {first.unavailable} first {first.unavailable === 1 ? 'attempt' : 'attempts'},
              {' '}{retry.unavailable} {retry.unavailable === 1 ? 'retry' : 'retries'}. Their marks are excluded from accuracy.
            </p>
          )}
          {types.length > 0 && (
            <table className="history-accuracy" aria-labelledby="reading-accuracy-heading">
              <thead>
                <tr>
                  <th scope="col">Question type</th>
                  <th scope="col">First attempts</th>
                  <th scope="col">Retries</th>
                </tr>
              </thead>
              <tbody>
                {types.map((type) => (
                  <tr key={type}>
                    <th scope="row">{questionTypeLabels[type]}</th>
                    <AccuracyCell stats={first.byType[type]} />
                    <AccuracyCell stats={retry.byType[type]} />
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </section>
  )
}

export function HistoryPage() {
  const [history, setHistory] = useState(() => {
    try {
      return { attempts: readAttempts(), error: '' }
    } catch (caught) {
      return { attempts: [], error: describeError(caught) }
    }
  })
  const { attempts, error } = history
  const [status, setStatus] = useState('')
  const [isImporting, setIsImporting] = useState(false)
  const importGeneration = useRef(0)

  const setAttempts = (nextAttempts: Attempt[]) =>
    setHistory((current) => ({ ...current, attempts: nextAttempts }))
  const setError = (nextError: string) => setHistory((current) => ({ ...current, error: nextError }))

  const heading = useHistoryRefresh(() => {
    try {
      setHistory({ attempts: readAttempts(), error: '' })
    } catch (caught) {
      setHistory({ attempts: [], error: describeError(caught) })
    }
  })

  useEffect(() => {
    return () => {
      importGeneration.current += 1
    }
  }, [])

  const exportHistory = () => {
    try {
      const snapshot = getAttemptExport()
      setAttempts(snapshot.attempts)
      const file = new Blob([snapshot.contents], { type: 'application/json' })
      const url = URL.createObjectURL(file)
      const link = document.createElement('a')
      link.href = url
      link.download = 'ielts-reading-history.json'
      document.body.append(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 0)
      setError('')
      setStatus(
        `Exported ${snapshot.attempts.length} ${snapshot.attempts.length === 1 ? 'attempt' : 'attempts'}.`,
      )
    } catch (caught) {
      setError(`Could not export history: ${describeError(caught)}`)
    }
  }

  const importHistory = async (file?: File) => {
    setStatus('')
    setError('')
    if (!file) return
    if (file.size > maxImportBytes) {
      setError('The selected file is too large. Import a history file no larger than 10 MB.')
      return
    }

    const generation = ++importGeneration.current
    setIsImporting(true)
    setStatus('Importing history file…')
    try {
      const source = await file.text()
      if (importGeneration.current !== generation) return
      const imported = parseAttemptArchive(source)
      const existing = readAttempts()
      const merged = mergeAttempts(existing, imported)
      writeAttempts(merged)
      setAttempts(readAttempts())
      const existingIds = new Set(existing.map(({ id }) => id))
      const addedIds = new Set(imported.filter(({ id }) => !existingIds.has(id)).map(({ id }) => id))
      const added = addedIds.size
      setStatus(`Imported ${added} new ${added === 1 ? 'attempt' : 'attempts'}; existing attempts were kept.`)
    } catch (caught) {
      if (importGeneration.current !== generation) return
      setStatus('')
      try {
        setAttempts(readAttempts())
        setError(`Could not import history: ${describeError(caught)} Some attempts may have been imported.`)
      } catch (refreshError) {
        setAttempts([])
        setError(
          `Could not import history: ${describeError(caught)} Could not refresh saved attempts: ${describeError(refreshError)}`,
        )
      }
    } finally {
      if (importGeneration.current === generation) setIsImporting(false)
    }
  }

  const removeHistory = () => {
    if (!window.confirm('Delete all saved attempts from this browser? This cannot be undone.')) return
    try {
      clearAttempts()
      setAttempts([])
      setError('')
      setStatus('All saved attempts were deleted from this browser.')
    } catch (caught) {
      setError(`Could not clear history: ${describeError(caught)}`)
    }
  }

  return (
    <>
      <a href={hrefs.library}>← All practice sets</a>
      <h1 ref={heading} tabIndex={-1}>Attempt history</h1>
      <p className="format-note">
        Attempts are saved only in this browser. Export a backup to move them to another device. Import merges attempts
        by ID and keeps existing entries.
      </p>

      <div className="history-actions">
        <button type="button" onClick={exportHistory} disabled={attempts.length === 0}>
          Export history
        </button>
        <label className="button button-secondary">
          Import history
          <input
            className="visually-hidden"
            type="file"
            accept="application/json,.json"
            aria-label="Import history file"
            disabled={isImporting}
            onChange={(event) => {
              const file = event.currentTarget.files?.[0]
              event.currentTarget.value = ''
              void importHistory(file)
            }}
          />
        </label>
        <button
          type="button"
          className="button-secondary"
          onClick={removeHistory}
          disabled={isImporting || (attempts.length === 0 && !error)}
        >
          Clear history
        </button>
      </div>

      {error && <p role="alert">{error}</p>}
      {status && <p role="status">{status}</p>}

      {(!error || attempts.length > 0) && <ReadingPerformance attempts={attempts} />}

      {attempts.length === 0 ? (
        <p className="empty-history">No saved attempts yet. Complete a practice set to see your scores here.</p>
      ) : (
        <ol className="history-list">
          {attempts.map((attempt) => {
            const completedAt = new Date(attempt.completedAt).toLocaleString()
            return (
              <li key={attempt.id} className="history-entry">
                <div>
                  <h2>{attempt.setTitle}</h2>
                  <p className="set-meta">
                    Section {attempt.section} · {completedAt}
                  </p>
                </div>
                <div className="history-entry-actions">
                  <p className="history-score" aria-label={`${attempt.earnedMarks} of ${attempt.maxMarks} marks`}>
                    {attempt.earnedMarks} / {attempt.maxMarks}
                  </p>
                  <a
                    className="button button-secondary"
                    href={hrefs.historyAttempt(attempt.id)}
                    aria-label={`Review ${attempt.setTitle} (${completedAt})`}
                  >
                    Review
                  </a>
                </div>
              </li>
            )
          })}
        </ol>
      )}
    </>
  )
}
