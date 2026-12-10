import { useEffect, useRef } from 'react'
import { findPracticeSet } from './content'
import { LibraryPage } from './pages/LibraryPage'
import { HistoryPage } from './pages/HistoryPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { PracticePage } from './pages/PracticePage'
import { hrefs, useHashRoute } from './router'

export default function App() {
  const route = useHashRoute()
  const set = route.name === 'practice' ? findPracticeSet(route.setId) : undefined

  // Navigating removes the focused link, so move focus to the new page heading. Comparing with the
  // previous route skips the initial load, including StrictMode's repeated mount effect.
  const routeKey = route.name === 'practice' ? `practice/${route.setId}` : route.name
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
          IELTS GT Reading Practice
        </a>
      </header>
      <main className="site-main">
        {route.name === 'library' && <LibraryPage />}
        {route.name === 'history' && <HistoryPage />}
        {route.name === 'practice' && set && <PracticePage key={set.id} set={set} />}
        {(route.name === 'not-found' || (route.name === 'practice' && !set)) && <NotFoundPage />}
      </main>
    </>
  )
}
