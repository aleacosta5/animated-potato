import { speakingTopics } from '../content/speaking'
import { hrefs } from '../router'

const parts = [
  {
    part: 1 as const,
    heading: 'Part 1: Everyday topics',
    description: 'Short questions about familiar topics. Answer each one in two or three sentences.',
  },
  {
    part: 2 as const,
    heading: 'Parts 2 and 3: Cue cards and discussion',
    description: 'Prepare for 1 minute, talk for up to 2 minutes, then discuss related questions in more depth.',
  },
]

export function SpeakingLibraryPage() {
  return (
    <>
      <h1>Speaking practice</h1>
      <p className="format-note">
        The Speaking test is a face-to-face interview of 11 to 14 minutes in three parts. Practise answering out loud.
        You can record yourself on your phone and listen back. This site does not record, save or mark your answers.
      </p>
      {parts.map(({ part, heading, description }) => (
        <section key={part} aria-labelledby={`speaking-part-${part}`}>
          <h2 id={`speaking-part-${part}`}>{heading}</h2>
          <p className="set-meta">{description}</p>
          <ul className="set-list">
            {speakingTopics
              .filter((topic) => topic.part === part)
              .map((topic) => (
                <li key={topic.id} className="set-card">
                  <h3>
                    <a href={hrefs.speakingTopic(topic.id)}>{topic.title}</a>
                  </h3>
                  <p className="set-meta">
                    {topic.part === 1 ? `${topic.questions.length} questions` : topic.cueCard.task}
                  </p>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </>
  )
}
