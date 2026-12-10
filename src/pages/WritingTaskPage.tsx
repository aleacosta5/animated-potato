import { useState } from 'react'
import {
  countWords,
  criteria,
  criterionLabel,
  taskRequirements,
  writingTypeLabels,
  type WritingTask,
} from '../content/writing'
import { hrefs } from '../router'

export function WritingTaskPage({ task }: { task: WritingTask }) {
  const [showModel, setShowModel] = useState(false)
  const { minWords, minutes } = taskRequirements[task.task]

  return (
    <article className="writing-task">
      <a href={hrefs.writing}>← All writing tasks</a>
      <h1>{task.title}</h1>
      <p className="set-meta">
        Task {task.task} · {writingTypeLabels[task.type]} · About {minutes} minutes · At least {minWords} words
      </p>

      <section className="writing-prompt" aria-labelledby="writing-prompt-heading">
        <h2 id="writing-prompt-heading">Prompt</h2>
        {task.task === 1 ? (
          <>
            <p>{task.prompt.situation}</p>
            <p>{task.prompt.instruction}</p>
            <ul>
              {task.prompt.bullets.map((bullet) => (
                <li key={bullet}>{bullet}</li>
              ))}
            </ul>
            <p>Write at least {minWords} words. You do not need to write any addresses.</p>
          </>
        ) : (
          <>
            <p>{task.prompt.statement}</p>
            <p>{task.prompt.question}</p>
            <p>Write at least {minWords} words.</p>
          </>
        )}
      </section>

      <p className="note">Write your own answer before opening the model. Your writing is not saved or marked here.</p>
      <button
        type="button"
        aria-expanded={showModel}
        aria-controls="model-answer"
        onClick={() => setShowModel((shown) => !shown)}
      >
        {showModel ? 'Hide model answer' : 'Show model answer'}
      </button>

      <div id="model-answer" hidden={!showModel}>
        <section className="model-answer" aria-labelledby="model-answer-heading">
          <h2 id="model-answer-heading">Model answer</h2>
          <p className="set-meta">{countWords(task.modelAnswer)} words</p>
          {task.modelAnswer.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </section>

        <section aria-labelledby="model-notes-heading">
          <h2 id="model-notes-heading">Why it works</h2>
          <p className="set-meta">
            Notes follow the four public IELTS writing criteria. They describe this answer; they are not a band score.
          </p>
          <dl className="criteria-notes">
            {criteria.map((criterion) => (
              <div key={criterion}>
                <dt>{criterionLabel(criterion, task.task)}</dt>
                <dd>{task.notes.find((note) => note.criterion === criterion)?.text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="useful-language-heading">
          <h2 id="useful-language-heading">Useful language</h2>
          <ul>
            {task.usefulLanguage.map((phrase) => (
              <li key={phrase}>{phrase}</li>
            ))}
          </ul>
        </section>
      </div>
    </article>
  )
}
