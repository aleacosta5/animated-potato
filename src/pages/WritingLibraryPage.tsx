import { taskRequirements, writingTasks, writingTypeLabels } from '../content/writing'
import { hrefs } from '../router'

export function WritingLibraryPage() {
  return (
    <>
      <h1>Writing model answers</h1>
      <p className="format-note">
        Read a prompt and write your own answer first, on paper or in a text editor, within the suggested time. Then
        open the model answer and compare. Nothing is marked automatically, and the model answers have not been scored
        by an IELTS examiner.
      </p>
      {([1, 2] as const).map((taskNumber) => {
        const { minWords, minutes } = taskRequirements[taskNumber]
        return (
          <section key={taskNumber} aria-labelledby={`writing-task-${taskNumber}`}>
            <h2 id={`writing-task-${taskNumber}`}>Task {taskNumber}: {taskNumber === 1 ? 'Letters' : 'Essays'}</h2>
            <p className="set-meta">
              About {minutes} minutes · At least {minWords} words
            </p>
            <ul className="set-list">
              {writingTasks
                .filter((task) => task.task === taskNumber)
                .map((task) => (
                  <li key={task.id} className="set-card">
                    <p className="set-meta">{writingTypeLabels[task.type]}</p>
                    <h3>
                      <a href={hrefs.writingTask(task.id)}>{task.title}</a>
                    </h3>
                  </li>
                ))}
            </ul>
          </section>
        )
      })}
    </>
  )
}
