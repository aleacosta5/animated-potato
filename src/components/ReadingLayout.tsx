import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import type { PracticeSet } from '../content/schema'
import type { TextRange } from '../content/textMatching'
import { PassageView } from './PassageView'
import { ResultsView, type ResultsDetails } from './ResultsView'

interface Props {
  set: PracticeSet
  questionLabel: string
  questionPanel?: RefObject<HTMLElement | null>
  results?: ResultsDetails
  children?: ReactNode
}

interface EvidenceOrigin {
  button: HTMLButtonElement
  left: number
  top: number
  panelTop: number
}

type View = 'passage' | 'questions'

// Must match the split-layout breakpoint in index.css.
const wideQuery = '(min-width: 900px)'

// Without matchMedia (for example in tests), keep the split layout and show both panels.
const isNarrow = () => window.matchMedia?.(wideQuery).matches === false

export function ReadingLayout({ set, questionLabel, questionPanel, results, children }: Props) {
  const internalPanel = useRef<HTMLElement>(null)
  const panel = questionPanel ?? internalPanel
  const layout = useRef<HTMLDivElement>(null)
  const passagePanel = useRef<HTMLElement>(null)
  const quoteRef = useRef<HTMLElement>(null)
  const origin = useRef<EvidenceOrigin | null>(null)
  const [highlight, setHighlight] = useState<{ paragraphId: string; range: TextRange } | null>(null)
  const passageId = useId()
  const questionsId = useId()

  // Narrow screens show one panel at a time, each keeping its own window scroll position.
  const [narrow, setNarrow] = useState(isNarrow)
  const [view, setView] = useState<View>(results ? 'questions' : 'passage')
  const positions = useRef<Partial<Record<View, number>>>({})
  const pendingScroll = useRef<number | null>(null)
  const revealFocus = useRef(false)

  const showView = (next: View) => {
    if (next === view) return
    if (narrow) {
      positions.current[view] = window.scrollY
      const layoutTop = layout.current!.getBoundingClientRect().top + window.scrollY
      pendingScroll.current = positions.current[next] ?? Math.min(window.scrollY, layoutTop)
    }
    setView(next)
  }

  useLayoutEffect(() => {
    const target = pendingScroll.current
    if (target === null) return
    pendingScroll.current = null
    window.scrollTo(0, target)
  }, [view])

  // Update the width and view together, before the browser drops focus from a newly hidden panel.
  useEffect(() => {
    const query = window.matchMedia?.(wideQuery)
    if (!query) return
    const onChange = () => {
      const nextNarrow = !query.matches
      positions.current = {}
      setNarrow(nextNarrow)
      if (!nextNarrow) return
      const focused = document.activeElement
      if (passagePanel.current?.contains(focused)) setView('passage')
      else if (panel.current?.contains(focused)) setView('questions')
      else return
      revealFocus.current = true
    }
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [panel])

  // The desktop panels scroll internally, so a focused control can land off-screen once they flow in the page.
  useLayoutEffect(() => {
    if (!revealFocus.current) return
    revealFocus.current = false
    document.activeElement?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }, [narrow])

  useLayoutEffect(() => {
    if (highlight) {
      quoteRef.current?.focus({ preventScroll: true })
      quoteRef.current?.scrollIntoView?.({ block: 'center', inline: 'nearest' })
      return
    }

    // On stacked layouts, removing the return button moves the results. Restore after it is gone.
    const previous = origin.current
    if (!previous) return
    origin.current = null
    if (!previous.button.isConnected) {
      panel.current?.querySelector<HTMLElement>('#results-heading')?.focus()
      return
    }

    previous.button.focus({ preventScroll: true })
    if (window.scrollX !== previous.left || window.scrollY !== previous.top) {
      window.scrollTo(previous.left, previous.top)
    }
    if (panel.current && panel.current.scrollTop !== previous.panelTop) {
      panel.current.scrollTo(0, previous.panelTop)
    }
    previous.button.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }, [highlight, panel])

  return (
    <div ref={layout} className="practice-layout">
      {narrow && (
        <div className="view-switcher" role="group" aria-label="Practice view">
          <button
            type="button"
            className="button-secondary"
            aria-pressed={view === 'passage'}
            aria-controls={passageId}
            onClick={() => showView('passage')}
          >
            Passage
          </button>
          <button
            type="button"
            className="button-secondary"
            aria-pressed={view === 'questions'}
            aria-controls={questionsId}
            onClick={() => showView('questions')}
          >
            {results ? 'Results' : 'Questions'}
          </button>
        </div>
      )}
      <section
        ref={passagePanel}
        id={passageId}
        className="passage-panel"
        aria-label="Reading passages"
        tabIndex={0}
        hidden={narrow && view !== 'passage'}
      >
        <PassageView
          passages={set.stimulus.passages}
          highlight={highlight && {
            ...highlight,
            quoteRef,
            onReturn: () => {
              setHighlight(null)
              setView('questions')
            },
          }}
        />
      </section>
      <section
        ref={panel}
        id={questionsId}
        className="question-panel"
        aria-label={questionLabel}
        hidden={narrow && view !== 'questions'}
      >
        {results ? (
          <ResultsView
            {...results}
            set={set}
            onShowEvidence={(button, paragraphId, range) => {
              origin.current = {
                button,
                left: window.scrollX,
                top: window.scrollY,
                panelTop: panel.current!.scrollTop,
              }
              // Evidence is a detour: keep the reader's own passage position for the Passage button.
              positions.current.questions = window.scrollY
              setHighlight({ paragraphId, range })
              setView('passage')
            }}
            onClearEvidence={() => {
              origin.current = null
              setHighlight(null)
            }}
          />
        ) : children}
      </section>
    </div>
  )
}
