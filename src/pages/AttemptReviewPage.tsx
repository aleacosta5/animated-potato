import { useEffect, useRef, useState } from 'react'
import { reviewAttempt } from '../attemptReview'
import { findAttempt, type Attempt } from '../attempts'
import { PassageView } from '../components/PassageView'
import { ResultsView } from '../components/ResultsView'
import { findPracticeSet } from '../content'
import { hrefs } from '../router'

const textSizes = ['Small', 'Medium', 'Large'] as const
type TextSize = (typeof textSizes)[number]

const reviewNote =
  'This is a raw score for a mini practice set, not an IELTS band score. Reviewing a saved attempt does not create a new history entry.'

function describeError(error: unknown): string {
  return error instanceof Error || error instanceof DOMException
    ? error.message
    : 'An unexpected storage error occurred.'
}

function loadAttempt(attemptId: string): { attempt: Attempt | undefined; error: string } {
  try {
    return { attempt: findAttempt(attemptId), error: '' }
  } catch (caught) {
    return { attempt: undefined, error: describeError(caught) }
  }
}

export function AttemptReviewPage({ attemptId }: { attemptId: string }) {
  const [loaded, setLoaded] = useState(() => loadAttempt(attemptId))
  const [textSize, setTextSize] = useState<TextSize>('Medium')
  const { attempt, error } = loaded
  const previousFocus = useRef<Element | null>(null)

  useEffect(() => {
    if (previousFocus.current && !previousFocus.current.isConnected && document.activeElement === document.body) {
      document.querySelector<HTMLElement>('.attempt-review h1')?.focus()
    }
    previousFocus.current = null
  }, [loaded])

  useEffect(() => {
    let refreshTimer: number | undefined
    const scheduleRefresh = () => {
      window.clearTimeout(refreshTimer)
      refreshTimer = window.setTimeout(() => {
        previousFocus.current = document.activeElement
        setLoaded(loadAttempt(attemptId))
      }, 50)
    }
    window.addEventListener('storage', scheduleRefresh)
    return () => {
      window.removeEventListener('storage', scheduleRefresh)
      window.clearTimeout(refreshTimer)
    }
  }, [attemptId])

  if (!attempt) {
    return (
      <section className="attempt-review empty-state">
        <h1 tabIndex={-1}>{error ? 'Saved attempt unavailable' : 'Saved attempt not found'}</h1>
        {error ? <p role="alert">{error}</p> : (
          <p>This attempt may have been cleared or saved in a different browser or on another device.</p>
        )}
        <div className="actions">
          <a className="button" href={hrefs.history}>
            Back to attempt history
          </a>
          <a className="button button-secondary" href={hrefs.library}>
            Back to practice sets
          </a>
        </div>
      </section>
    )
  }

  const completedAt = new Date(attempt.completedAt).toLocaleString()
  const review = reviewAttempt(attempt, findPracticeSet(attempt.setId))

  if (review.status !== 'ready') {
    const unavailableReason =
      review.status === 'missing-set'
        ? 'Detailed answers, explanations, and evidence are unavailable because this practice set is no longer included in the app. Your original saved score is shown above.'
        : review.status === 'version-mismatch'
          ? `Detailed review requires the same practice set version (saved version ${attempt.setVersion}, current version ${review.set.version}). Your original saved score is shown above.`
          : 'Detailed answers, explanations, and evidence are unavailable because the saved responses do not match the saved score or questions for this practice set. Your original saved score is shown above.'

    return (
      <section className="attempt-review empty-state">
        <h1 tabIndex={-1}>{attempt.setTitle}</h1>
        <p className="set-meta">
          Section {attempt.section} · Completed {completedAt}
        </p>
        <p className="score">
          <strong>
            {attempt.earnedMarks} / {attempt.maxMarks}
          </strong>{' '}
          marks
        </p>
        <p className="note">{reviewNote}</p>
        <p className="format-note">{unavailableReason}</p>
        <div className="actions">
          <a className="button" href={hrefs.history}>
            Back to attempt history
          </a>
          {review.status !== 'missing-set' && (
            <a className="button button-secondary" href={hrefs.practice(review.set.id)}>
              Practice current set
            </a>
          )}
        </div>
      </section>
    )
  }

  return (
    <div className={`attempt-review practice text-${textSize.toLowerCase()}`}>
      <div className="practice-header">
        <div>
          <a href={hrefs.history}>← Attempt history</a>
          <h1 tabIndex={-1}>{attempt.setTitle}</h1>
          <p className="set-meta">
            Section {attempt.section} · Completed {completedAt}
          </p>
        </div>
        <div className="text-size" role="group" aria-label="Text size">
          {textSizes.map((size) => (
            <button
              key={size}
              type="button"
              className="button-secondary"
              aria-pressed={size === textSize}
              onClick={() => setTextSize(size)}
            >
              {size}
            </button>
          ))}
        </div>
      </div>

      <button
        className="jump-to-result button-secondary"
        type="button"
        onClick={() => document.getElementById('results-heading')?.focus()}
      >
        Jump to saved result
      </button>
      <div className="practice-layout">
        <section className="passage-panel" aria-label="Reading passages" tabIndex={0}>
          <PassageView passages={review.set.stimulus.passages} />
        </section>

        <section className="question-panel" aria-label="Saved attempt results">
          <ResultsView
            set={review.set}
            result={review.result}
            heading="Saved result"
            note={reviewNote}
            actions={
              <>
                <a className="button" href={hrefs.practice(review.set.id)}>
                  Practice this set again
                </a>
                <a className="button button-secondary" href={hrefs.history}>
                  Back to attempt history
                </a>
              </>
            }
          />
        </section>
      </div>
    </div>
  )
}
