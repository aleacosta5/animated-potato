import { findPracticeSet } from './content'
import { LibraryPage } from './pages/LibraryPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { PracticePage } from './pages/PracticePage'
import { hrefs, useHashRoute } from './router'

export default function App() {
  const route = useHashRoute()
  const set = route.name === 'practice' ? findPracticeSet(route.setId) : undefined

  return (
    <>
      <header className="site-header">
        <a className="site-title" href={hrefs.library}>
          IELTS GT Reading Practice
        </a>
      </header>
      <main className="site-main">
        {route.name === 'library' && <LibraryPage />}
        {route.name === 'practice' && set && <PracticePage key={set.id} set={set} />}
        {(route.name === 'not-found' || (route.name === 'practice' && !set)) && <NotFoundPage />}
      </main>
    </>
  )
}
