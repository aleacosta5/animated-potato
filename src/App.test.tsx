import { act, render, screen } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import App from './App'
import { saveAttempt } from './attempts'
import { findPracticeSet, practiceSets } from './content'
import { speakingTopics } from './content/speaking'
import { writingTasks } from './content/writing'
import { hrefs } from './router'

const navigate = (href: string) =>
  act(() => {
    window.location.hash = href
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  })

beforeAll(() => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
})

afterEach(() => {
  window.location.hash = ''
  window.localStorage.clear()
})

describe('App navigation focus', () => {
  it('leaves focus alone on first load and focuses the new page heading after navigating', () => {
    const attemptId = '00000000-0000-4000-8000-000000000001'
    const set = findPracticeSet('community-centre-notices')!
    saveAttempt({
      id: attemptId,
      setId: set.id,
      setTitle: set.title,
      setVersion: set.version,
      section: set.section,
      completedAt: '2026-12-01T10:00:00.000Z',
      earnedMarks: 0,
      maxMarks: 8,
      responses: {},
    })

    render(
      <StrictMode>
        <App />
      </StrictMode>,
    )
    expect(document.body).toHaveFocus()

    navigate(hrefs.practice(practiceSets[0].id))
    expect(screen.getByRole('heading', { level: 1, name: practiceSets[0].title })).toHaveFocus()

    navigate(hrefs.history)
    expect(screen.getByRole('heading', { level: 1, name: 'Attempt history' })).toHaveFocus()

    navigate(hrefs.historyAttempt(attemptId))
    expect(screen.getByRole('heading', { level: 1, name: set.title })).toHaveFocus()

    navigate(hrefs.historyAttempt('00000000-0000-4000-8000-000000000099'))
    expect(screen.getByRole('heading', { level: 1, name: 'Saved attempt not found' })).toHaveFocus()

    navigate(hrefs.library)
    expect(screen.getByRole('heading', { level: 1, name: 'Reading practice sets' })).toHaveFocus()

    navigate(hrefs.writing)
    expect(screen.getByRole('heading', { level: 1, name: 'Writing model answers' })).toHaveFocus()
    expect(screen.getByRole('link', { name: 'Writing' })).toHaveAttribute('aria-current', 'page')

    navigate(hrefs.writingTask(writingTasks[0].id))
    expect(screen.getByRole('heading', { level: 1, name: writingTasks[0].title })).toHaveFocus()

    navigate(hrefs.writingTask('missing'))
    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toHaveFocus()

    navigate(hrefs.speaking)
    expect(screen.getByRole('heading', { level: 1, name: 'Speaking practice' })).toHaveFocus()
    expect(screen.getByRole('link', { name: 'Speaking' })).toHaveAttribute('aria-current', 'page')

    navigate(hrefs.speakingTopic(speakingTopics[0].id))
    expect(screen.getByRole('heading', { level: 1, name: speakingTopics[0].title })).toHaveFocus()

    navigate(hrefs.speakingTopic('missing'))
    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toHaveFocus()
  })
})
