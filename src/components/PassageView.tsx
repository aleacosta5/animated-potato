import type { Passage } from '../content/schema'

export function PassageView({ passages }: { passages: Passage[] }) {
  return (
    <div className="passages">
      {passages.map((passage) => (
        <article key={passage.id} className="passage" aria-labelledby={`passage-${passage.id}`}>
          <h2 id={`passage-${passage.id}`}>{passage.title}</h2>
          {passage.paragraphs.map((paragraph) => (
            <p key={paragraph.id}>{paragraph.text}</p>
          ))}
        </article>
      ))}
    </div>
  )
}
