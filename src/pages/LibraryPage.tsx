import { practiceSets } from '../content'
import { questionTypeLabels } from '../content/schema'
import { hrefs } from '../router'
import { countAnswered } from '../scoring'

export function LibraryPage() {
  return (
    <>
      <h1>Reading practice sets</h1>
      <p>
        <a href={hrefs.history}>View attempt history</a>
      </p>
      <p className="format-note">
        These are <strong>mini practice sets</strong>, shorter than the real General Training Reading test (3 sections,
        40 questions, 60 minutes). They currently use multiple-choice questions only. Scores are raw marks, not IELTS
        band scores.
      </p>
      <ul className="set-list">
        {practiceSets.map((set) => {
          const { total } = countAnswered(set, {})
          const types = [...new Set(set.questionGroups.map((group) => questionTypeLabels[group.type]))]
          return (
            <li key={set.id} className="set-card">
              <p className="set-meta">
                Section {set.section} · {set.context}
              </p>
              <h2>
                <a href={hrefs.practice(set.id)}>{set.title}</a>
              </h2>
              <p>{set.summary}</p>
              <dl className="set-facts">
                <div>
                  <dt>Questions</dt>
                  <dd>{total}</dd>
                </div>
                <div>
                  <dt>Suggested time</dt>
                  <dd>{set.estimatedMinutes} min</dd>
                </div>
                <div>
                  <dt>Question types</dt>
                  <dd>{types.join(', ')}</dd>
                </div>
              </dl>
            </li>
          )
        })}
      </ul>
    </>
  )
}
