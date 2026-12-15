import { useEffect, useRef } from 'react'
import { findPracticeSet } from './content'
import { findSpeakingTopic } from './content/speaking'
import { findWritingTask } from './content/writing'
import { AttemptReviewPage } from './pages/AttemptReviewPage'
import { LibraryPage } from './pages/LibraryPage'
import { HistoryPage } from './pages/HistoryPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { PracticePage } from './pages/PracticePage'
import { SpeakingLibraryPage } from './pages/SpeakingLibraryPage'
import { SpeakingTopicPage } from './pages/SpeakingTopicPage'
import { WritingLibraryPage } from './pages/WritingLibraryPage'
import { WritingTaskPage } from './pages/WritingTaskPage'
import { hrefs, useHashRoute, type Route } from './router'

function routeKeyOf(route: Route): string {
  if (route.name === 'history-attempt') return `history/${route.attemptId}`
  if (route.name === 'practice') return `practice/${route.setId}`
  if (route.name === 'writing-task') return `writing/${route.taskId}`
  if (route.name === 'speaking-topic') return `speaking/${route.topicId}`
  return route.name
}

export default function App() {
  const route = useHashRoute()
  const set = route.name === 'practice' ? findPracticeSet(route.setId) : undefined
  const writingTask = route.name === 'writing-task' ? findWritingTask(route.taskId) : undefined
  const speakingTopic = route.name === 'speaking-topic' ? findSpeakingTopic(route.topicId) : undefined
  const notFound =
    route.name === 'not-found' ||
    (route.name === 'practice' && !set) ||
    (route.name === 'writing-task' && !writingTask) ||
    (route.name === 'speaking-topic' && !speakingTopic)
  const skill =
    route.name === 'writing' || route.name === 'writing-task'
      ? 'writing'
      : route.name === 'speaking' || route.name === 'speaking-topic'
        ? 'speaking'
        : 'reading'

  // Navigating removes the focused link, so move focus to the new page heading. Comparing with the
  // previous route skips the initial load, including StrictMode's repeated mount effect.
  const routeKey = routeKeyOf(route)
  const previousRouteKey = useRef(routeKey)
  useEffect(() => {
    if (previousRouteKey.current === routeKey) return
    previousRouteKey.current = routeKey
    const heading = document.querySelector<HTMLElement>('main h1')
    heading?.setAttribute('tabindex', '-1')
    heading?.focus()
  }, [routeKey])

  return (
    <>
      <header className="site-header">
        <a className="site-title" href={hrefs.library}>
          IELTS GT Practice
        </a>
        <nav aria-label="Skills">
          <ul className="site-nav">
            <li>
              <a href={hrefs.library} aria-current={skill === 'reading' ? 'page' : undefined}>
                Reading
              </a>
            </li>
            <li>
              <a href={hrefs.writing} aria-current={skill === 'writing' ? 'page' : undefined}>
                Writing
              </a>
            </li>
            <li>
              <a href={hrefs.speaking} aria-current={skill === 'speaking' ? 'page' : undefined}>
                Speaking
              </a>
            </li>
          </ul>
        </nav>
      </header>
      <main className="site-main">
        {route.name === 'library' && <LibraryPage />}
        {route.name === 'history' && <HistoryPage />}
        {route.name === 'history-attempt' && (
          <AttemptReviewPage key={route.attemptId} attemptId={route.attemptId} />
        )}
        {route.name === 'practice' && set && <PracticePage key={set.id} set={set} />}
        {route.name === 'writing' && <WritingLibraryPage />}
        {writingTask && <WritingTaskPage key={writingTask.id} task={writingTask} />}
        {route.name === 'speaking' && <SpeakingLibraryPage />}
        {speakingTopic && <SpeakingTopicPage key={speakingTopic.id} topic={speakingTopic} />}
        {notFound && <NotFoundPage />}
      </main>
    </>
  )
}
