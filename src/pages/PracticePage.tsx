import { useEffect, useMemo, useRef, useState } from 'react'
import { saveAttempt } from '../attempts'
import { PassageView } from '../components/PassageView'
import { QuestionItemView } from '../components/QuestionItemView'
import { ResultsView } from '../components/ResultsView'
import type { PracticeSet, QuestionItem, Responses } from '../content/schema'
import { hrefs } from '../router'
import { countAnswered, getResponse, normalizeResponse, scoreSet } from '../scoring'

type Phase = 'answering' | 'confirming' | 'submitted'
const textSizes = ['Small', 'Medium', 'Large'] as const
type TextSize = (typeof textSizes)[number]

export function PracticePage({ set }: { set: PracticeSet }) {
  const [responses, setResponses] = useState<Responses>({})
  const [phase, setPhase] = useState<Phase>('answering')
  const [textSize, setTextSize] = useState<TextSize>('Medium')
  const progress = countAnswered(set, responses)
  const result = useMemo(() => (phase === 'submitted' ? scoreSet(set, responses) : null), [phase, set, responses])
  const attemptRecorded = useRef(false)
  const [saveError, setSaveError] = useState('')

  const questionPanel = useRef<HTMLElement>(null)
  const showingResults = phase === 'submitted'
  // Compare with the previous phase rather than a first-render flag, because StrictMode reruns mount effects.
  const previousShowingResults = useRef(showingResults)

  // On wide screens the question panel scrolls independently, so reset it as well as the window.
  // Submit and retry replace the focused button, so move focus to the start of the new content.
  useEffect(() => {
    questionPanel.current?.scrollTo?.(0, 0)
    window.scrollTo(0, 0)
    if (previousShowingResults.current === showingResults) return
    previousShowingResults.current = showingResults
    const target = showingResults
      ? questionPanel.current?.querySelector<HTMLElement>('#results-heading')
      : questionPanel.current?.querySelector<HTMLElement>('input')
    target?.focus()
  }, [showingResults])

  // Opening or closing the unanswered-questions prompt also removes the focused button,
  // so the handler records which element should receive focus after the next render.
  const pendingFocusId = useRef<string | null>(null)
  useEffect(() => {
    if (!pendingFocusId.current) return
    const target = document.getElementById(pendingFocusId.current)
    const control = target?.querySelector('input') ?? target
    control?.focus()
    pendingFocusId.current = null
  }, [phase])

  const submit = () => {
    if (phase === 'answering' && progress.answered < progress.total) {
      pendingFocusId.current = 'submit-anyway'
      setPhase('confirming')
      return
    }
    if (!attemptRecorded.current) {
      attemptRecorded.current = true
      const score = scoreSet(set, responses)
      try {
        saveAttempt({
          id: crypto.randomUUID(),
          setId: set.id,
          setTitle: set.title,
          setVersion: set.version,
          section: set.section,
          completedAt: new Date().toISOString(),
          earnedMarks: score.earnedMarks,
          maxMarks: score.maxMarks,
          responses: Object.fromEntries(
            Object.entries(responses).filter(([, response]) => typeof response !== 'string' || response.trim()),
          ),
        })
        setSaveError('')
      } catch (error) {
        setSaveError(
          `Your result is available, but this attempt could not be saved: ${
            error instanceof Error ? error.message : 'an unexpected storage error occurred.'
          }`,
        )
      }
    }
    setPhase('submitted')
  }

  const keepWorking = () => {
    const items = set.questionGroups.flatMap<QuestionItem>((group) => group.items)
    const unanswered = items.find(
      (item) => normalizeResponse(item, getResponse(responses, item.id)).selected.length < item.numbers.length,
    )
    const item = unanswered ?? items[0]
    pendingFocusId.current = `question-${item.id}`
    setPhase('answering')
  }

  const retry = () => {
    attemptRecorded.current = false
    setSaveError('')
    setResponses({})
    setPhase('answering')
  }

  return (
    <div className={`practice text-${textSize.toLowerCase()}`}>
      <div className="practice-header">
        <div>
          <a href={hrefs.library}>← All practice sets</a>
          <h1>{set.title}</h1>
          <p className="set-meta">
            Section {set.section} · {set.context} · Suggested time {set.estimatedMinutes} min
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

      <div className="practice-layout">
        <section className="passage-panel" aria-label="Reading passages" tabIndex={0}>
          <PassageView passages={set.stimulus.passages} />
        </section>

        <section ref={questionPanel} className="question-panel" aria-label={result ? 'Results' : 'Questions'}>
          {result ? (
            <ResultsView set={set} result={result} onRetry={retry} saveError={saveError} />
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault()
                submit()
              }}
            >
              {set.questionGroups.map((group) => (
                <div key={group.id} className="question-group">
                  <p className="instructions">{group.instructions}</p>
                  {group.items.map((item) => (
                    <QuestionItemView
                      key={item.id}
                      item={item}
                      type={group.type}
                      response={getResponse(responses, item.id)}
                      onChange={(response) => {
                        setResponses((current) => ({ ...current, [item.id]: response }))
                        if (phase === 'confirming') setPhase('answering')
                      }}
                    />
                  ))}
                </div>
              ))}

              <div className="submit-bar">
                <p aria-live="polite">
                  Answered {progress.answered} of {progress.total}
                </p>
                {phase === 'confirming' ? (
                  <div className="confirm" role="alert">
                    <p>
                      You have {progress.total - progress.answered} unanswered{' '}
                      {progress.total - progress.answered === 1 ? 'question' : 'questions'}. Unanswered questions
                      score zero.
                    </p>
                    <div className="actions">
                      <button type="submit" id="submit-anyway">
                        Submit anyway
                      </button>
                      <button type="button" className="button-secondary" onClick={keepWorking}>
                        Keep working
                      </button>
                    </div>
                  </div>
                ) : (
                  <button type="submit">Submit answers</button>
                )}
              </div>
            </form>
          )}
        </section>
      </div>
    </div>
  )
}
