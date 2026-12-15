import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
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

export function ReadingLayout({ set, questionLabel, questionPanel, results, children }: Props) {
  const internalPanel = useRef<HTMLElement>(null)
  const panel = questionPanel ?? internalPanel
  const quoteRef = useRef<HTMLElement>(null)
  const origin = useRef<EvidenceOrigin | null>(null)
  const [highlight, setHighlight] = useState<{ paragraphId: string; range: TextRange } | null>(null)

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
    <div className="practice-layout">
      <section className="passage-panel" aria-label="Reading passages" tabIndex={0}>
        <PassageView
          passages={set.stimulus.passages}
          highlight={highlight && { ...highlight, quoteRef, onReturn: () => setHighlight(null) }}
        />
      </section>
      <section ref={panel} className="question-panel" aria-label={questionLabel}>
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
              setHighlight({ paragraphId, range })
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
