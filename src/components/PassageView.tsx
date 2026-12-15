import { Fragment, type Ref } from 'react'
import type { Passage } from '../content/schema'
import type { TextRange } from '../content/textMatching'

interface Props {
  passages: Passage[]
  highlight: {
    paragraphId: string
    range: TextRange
    quoteRef: Ref<HTMLElement>
    onReturn: () => void
  } | null
}

export function PassageView({ passages, highlight }: Props) {
  return (
    <div className="passages">
      {passages.map((passage) => (
        <article key={passage.id} className="passage" aria-labelledby={`passage-${passage.id}`}>
          <h2 id={`passage-${passage.id}`}>{passage.title}</h2>
          {passage.paragraphs.map(({ id, text }) => {
            if (highlight?.paragraphId !== id) return <p key={id}>{text}</p>
            const { start, end } = highlight.range
            return (
              <Fragment key={id}>
                <p>
                  {text.slice(0, start)}
                  <mark className="evidence-highlight" ref={highlight.quoteRef} tabIndex={-1}>
                    {text.slice(start, end)}
                  </mark>
                  {text.slice(end)}
                </p>
                <button type="button" className="button-secondary" onClick={highlight.onReturn}>
                  Return to question
                </button>
              </Fragment>
            )
          })}
        </article>
      ))}
    </div>
  )
}
