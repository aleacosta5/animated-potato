import { useEffect, useState } from 'react'
import { speakingTimings, type SpeakingTopic } from '../content/speaking'
import { hrefs } from '../router'

type Phase = 'idle' | 'preparing' | 'speaking' | 'done'

const announcements: Record<Phase, string> = {
  idle: '',
  preparing: 'Preparation started. You have 1 minute to make notes.',
  speaking: 'Start speaking now. You have up to 2 minutes.',
  done: 'Time is up. Move on to the Part 3 questions.',
}

const buttonLabels: Record<Phase, string> = {
  idle: 'Start 1-minute preparation',
  preparing: 'Start speaking now',
  speaking: 'Finish talk',
  done: 'Practise again',
}

function formatSeconds(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

function CueCardTimer() {
  const [phase, setPhase] = useState<Phase>('idle')
  const [endsAt, setEndsAt] = useState(0)
  const [now, setNow] = useState(() => Date.now())

  const start = (next: 'preparing' | 'speaking', at = Date.now()) => {
    const seconds = next === 'preparing' ? speakingTimings.preparationSeconds : speakingTimings.talkSeconds
    setPhase(next)
    setNow(at)
    setEndsAt(at + seconds * 1000)
  }

  // Comparing wall-clock time keeps the countdown accurate when the browser throttles timers.
  useEffect(() => {
    if (phase !== 'preparing' && phase !== 'speaking') return
    const interval = window.setInterval(() => {
      const current = Date.now()
      setNow(current)
      if (current < endsAt) return
      // A delayed callback must follow the original schedule, so the talk starts at the preparation deadline.
      if (phase === 'preparing' && current < endsAt + speakingTimings.talkSeconds * 1000) {
        start('speaking', endsAt)
        setNow(current)
      } else setPhase('done')
    }, 250)
    return () => window.clearInterval(interval)
  }, [phase, endsAt])

  // One button changes its label for each phase, so keyboard focus is never lost.
  const advance = () => {
    if (phase === 'preparing') start('speaking')
    else if (phase === 'speaking') setPhase('done')
    else start('preparing')
  }

  const running = phase === 'preparing' || phase === 'speaking'
  const remaining = Math.max(0, Math.ceil((endsAt - now) / 1000))

  return (
    <div className="cue-timer">
      {running && (
        <p className="timer-display" role="timer">
          {phase === 'preparing' ? 'Preparation' : 'Speaking'}: {formatSeconds(remaining)}
        </p>
      )}
      <p role="status" className={running ? 'visually-hidden' : undefined}>
        {announcements[phase]}
      </p>
      <button type="button" onClick={advance}>
        {buttonLabels[phase]}
      </button>
    </div>
  )
}

function QuestionList({ items }: { items: string[] }) {
  return (
    <ol className="speaking-questions">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ol>
  )
}

export function SpeakingTopicPage({ topic }: { topic: SpeakingTopic }) {
  return (
    <article className="speaking-topic">
      <a href={hrefs.speaking}>← All speaking topics</a>
      <h1>{topic.title}</h1>
      {topic.part === 1 ? (
        <>
          <p className="set-meta">Part 1 · About 4 to 5 minutes in the test</p>
          <p className="note">
            Answer each question out loud in two or three sentences. Give a reason or a short example rather than a
            one-word answer.
          </p>
          <QuestionList items={topic.questions} />
        </>
      ) : (
        <>
          <p className="set-meta">Parts 2 and 3 · About 3 to 4 minutes for Part 2, 4 to 5 minutes for Part 3</p>
          <section className="cue-card" aria-labelledby="cue-card-heading">
            <h2 id="cue-card-heading">Part 2: Cue card</h2>
            <p className="cue-card-task">{topic.cueCard.task}</p>
            <p>You should say:</p>
            <ul>
              {topic.cueCard.bullets.map((bullet) => (
                <li key={bullet}>{bullet}</li>
              ))}
            </ul>
            <p>{topic.cueCard.finalPrompt}</p>
          </section>
          <p className="note">
            You have 1 minute to prepare and may make notes. Then talk for up to 2 minutes. The examiner stops you
            when the time is up.
          </p>
          <CueCardTimer />
          <section aria-labelledby="discussion-heading">
            <h2 id="discussion-heading">Part 3: Discussion</h2>
            <p className="set-meta">
              Give longer answers. Explain your reasons, give examples and consider other points of view.
            </p>
            <QuestionList items={topic.discussion} />
          </section>
        </>
      )}
    </article>
  )
}
