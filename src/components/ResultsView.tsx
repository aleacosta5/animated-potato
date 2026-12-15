import { useState, type ReactNode } from 'react'
import type { PracticeSet, QuestionItem, QuestionType } from '../content/schema'
import { questionTypeLabels } from '../content/schema'
import { findQuoteRange, type TextRange } from '../content/textMatching'
import { hrefs } from '../router'
import { formatNumbers, type ItemResult, type SetResult } from '../scoring'

const statusText = (result: ItemResult) =>
  ({
    correct: '✓ Correct',
    partial: `◐ Partly correct: ${result.earnedMarks} of ${result.maxMarks} marks`,
    incorrect: '✗ Incorrect',
    unanswered: '– Not answered',
  })[result.status]

function describeAnswers(item: QuestionItem, type: QuestionType, values: string[]) {
  if (values.length === 0) return 'No answer'
  if ('maxWords' in item) return values.join(' / ')
  return values.map((id) => {
    const text = item.options.find((option) => option.id === id)?.text ?? id
    return type === 'true-false-not-given' ? text : `${id}: ${text}`
  }).join('; ')
}

export interface ResultsDetails {
  result: SetResult
  onRetry?: () => void
  saveError?: string
  heading?: string
  note?: string
  actions?: ReactNode
}

interface Props extends ResultsDetails {
  set: PracticeSet
  onShowEvidence: (button: HTMLButtonElement, paragraphId: string, range: TextRange) => void
  onClearEvidence: () => void
}

type ReviewFilter = 'all' | 'review'

const countQuestions = (results: readonly ItemResult[]) =>
  results.reduce((sum, result) => sum + result.numbers.length, 0)

const defaultNote =
  'This is a raw score for a mini practice set, not an IELTS band score. Attempts are saved only in this browser. Export a backup from attempt history to move them to another device.'

export function ResultsView({
  set,
  result,
  onRetry,
  saveError,
  heading = 'Your result',
  note = defaultNote,
  actions,
  onShowEvidence,
  onClearEvidence,
}: Props) {
  const paragraphs = new Map(
    set.stimulus.passages.flatMap(({ title, paragraphs }) => paragraphs.map(({ id, text }) => [id, { title, text }] as const)),
  )
  const items = new Map(set.questionGroups.flatMap((group) => group.items.map((item) => [item.id, item] as const)))
  const [filter, setFilter] = useState<ReviewFilter>('all')
  const toReview = result.items.filter((itemResult) => itemResult.status !== 'correct')
  // A refreshed result may have nothing left to review; then the filter controls are hidden, so show everything.
  const shown = filter === 'review' && toReview.length > 0 ? toReview : result.items
  const totalQuestions = countQuestions(result.items)
  const reviewQuestions = countQuestions(toReview)

  const changeFilter = (next: ReviewFilter) => {
    if (next === filter) return
    onClearEvidence()
    setFilter(next)
  }

  return (
    <section className="results" aria-labelledby="results-heading">
      <h2 id="results-heading" tabIndex={-1}>{heading}</h2>
      <p className="score">
        <strong>
          {result.earnedMarks} / {result.maxMarks}
        </strong>{' '}
        marks
      </p>
      <ul className="type-breakdown">
        {Object.entries(result.byType).map(([type, marks]) => (
          <li key={type}>
            {questionTypeLabels[type as keyof typeof questionTypeLabels]}: {marks.earned} / {marks.max}
          </li>
        ))}
      </ul>
      <p className="note">{note}</p>
      {saveError && <p role="alert">{saveError}</p>}
      <div className="actions">
        {actions ?? (
          <>
            {onRetry && (
              <button type="button" onClick={() => {
                onClearEvidence()
                onRetry()
              }}>
                Try again
              </button>
            )}
            <a className="button button-secondary" href={hrefs.library}>
              Back to practice sets
            </a>
          </>
        )}
      </div>

      {toReview.length === 0 ? (
        <p className="review-filter-note">Every question is correct.</p>
      ) : (
        <div className="review-filter">
          <div className="review-filter-options" role="group" aria-label="Questions to show">
            <button
              type="button"
              className="button-secondary"
              aria-pressed={filter === 'all'}
              aria-controls="review-list"
              onClick={() => changeFilter('all')}
            >
              All questions ({totalQuestions})
            </button>
            <button
              type="button"
              className="button-secondary"
              aria-pressed={filter === 'review'}
              aria-controls="review-list"
              onClick={() => changeFilter('review')}
            >
              Needs review ({reviewQuestions})
            </button>
          </div>
          <p role="status">
            {filter === 'review'
              ? `Showing ${reviewQuestions} of ${totalQuestions} questions: incorrect, partly correct, or not answered.`
              : `Showing all ${totalQuestions} questions.`}
          </p>
        </div>
      )}

      <ol className="review-list" id="review-list">
        {shown.map((itemResult) => {
          const item = items.get(itemResult.itemId)!
          return (
            <li key={item.id} className={`review review-${itemResult.status}`}>
              <h3>
                {formatNumbers(item.numbers)} <span className="review-status">{statusText(itemResult)}</span>
              </h3>
              <p className="review-prompt">{item.prompt}</p>
              <dl>
                <dt>Your answer</dt>
                <dd>{describeAnswers(item, itemResult.type, itemResult.selected)}</dd>
                <dt>Correct answer</dt>
                <dd>{describeAnswers(item, itemResult.type, item.answer)}</dd>
              </dl>
              {'maxWords' in item && itemResult.overLimit && <p>Your answer exceeds the word limit.</p>}
              <p>{item.explanation}</p>
              {item.evidence.map(({ paragraphId, quote, supports }, index) => {
                const paragraph = paragraphs.get(paragraphId)
                const range = paragraph && findQuoteRange(paragraph.text, quote)
                const quoteId = `evidence-${item.id}-${index}`
                const option = supports ? `, option ${supports}` : ''
                const quoteNumber = item.evidence.length > 1 ? `, quote ${index + 1}` : ''
                return (
                  <div key={quoteId} className="review-evidence">
                    <blockquote>
                      <p id={quoteId}>“{quote}”</p>
                      {paragraph && <footer>From: {paragraph.title}</footer>}
                    </blockquote>
                    {range ? (
                      <button
                        type="button"
                        className="button-secondary"
                        aria-label={`Show evidence for ${formatNumbers(item.numbers).toLowerCase()}${option}${quoteNumber}`}
                        aria-describedby={quoteId}
                        onClick={(event) => onShowEvidence(event.currentTarget, paragraphId, range)}
                      >
                        Show evidence
                      </button>
                    ) : <p>Evidence location unavailable.</p>}
                  </div>
                )
              })}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
