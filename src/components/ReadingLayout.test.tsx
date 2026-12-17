import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { saveAttempt } from '../attempts'
import { findPracticeSet } from '../content'
import { AttemptReviewPage } from '../pages/AttemptReviewPage'
import { PracticePage } from '../pages/PracticePage'
import { scoreSet } from '../scoring'

const set = findPracticeSet('community-centre-notices')!
const wideQuery = '(min-width: 900px)'
const savedAttempt = {
  id: '00000000-0000-4000-8000-000000000020',
  setId: set.id,
  setTitle: set.title,
  setVersion: set.version,
  section: set.section,
  completedAt: '2026-12-01T10:00:00.000Z',
  earnedMarks: scoreSet(set, {}).earnedMarks,
  maxMarks: scoreSet(set, {}).maxMarks,
  responses: {},
}

let wide = false
let scrollY = 0
let queryListeners: Array<Array<() => void>> = []

// Browsers dispatch a separate change event to each MediaQueryList and render between them, and they drop
// focus from an element that becomes hidden, so fire each list's listeners in its own act().
function setWide(next: boolean) {
  wide = next
  for (const listeners of queryListeners) {
    act(() => listeners.forEach((listener) => listener()))
    if (document.activeElement?.closest('[hidden]')) (document.activeElement as HTMLElement).blur()
  }
}

beforeEach(() => {
  wide = false
  scrollY = 0
  queryListeners = []
  // jsdom has no matchMedia, so stub one that can report a resize.
  vi.stubGlobal('matchMedia', (query: string) => {
    const listeners: Array<() => void> = []
    queryListeners.push(listeners)
    return {
      get matches() {
        return query === wideQuery ? wide : false
      },
      media: query,
      onchange: null,
      addEventListener: (_type: string, listener: () => void) => listeners.push(listener),
      removeEventListener: (_type: string, listener: () => void) => {
        listeners.splice(listeners.indexOf(listener) >>> 0, 1)
      },
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    } as unknown as MediaQueryList
  })
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => scrollY)
  vi.spyOn(window, 'scrollTo').mockImplementation(((x: number | ScrollToOptions, y?: number) => {
    scrollY = typeof x === 'number' ? y! : x.top ?? scrollY
  }) as typeof window.scrollTo)
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

// Hidden panels have no accessible name, so locate them by their labels directly.
const passagePanel = () => document.querySelector<HTMLElement>('section[aria-label="Reading passages"]')!
const questionPanel = (name = 'Questions') => document.querySelector<HTMLElement>(`section[aria-label="${name}"]`)!
const viewButton = (name: string) => within(screen.getByRole('group', { name: 'Practice view' })).getByRole('button', { name })

describe('ReadingLayout on narrow screens', () => {
  it('switches between the passage and questions while keeping answers and each scroll position', async () => {
    const user = userEvent.setup()
    render(<PracticePage set={set} />)

    expect(viewButton('Passage')).toHaveAttribute('aria-pressed', 'true')
    expect(passagePanel()).toBeVisible()
    expect(questionPanel()).not.toBeVisible()

    scrollY = 900
    await user.click(viewButton('Questions'))
    expect(viewButton('Questions')).toHaveAttribute('aria-pressed', 'true')
    expect(viewButton('Questions')).toHaveFocus()
    expect(passagePanel()).not.toBeVisible()
    expect(questionPanel()).toBeVisible()

    const [first] = set.questionGroups[0].items
    const answer = document.getElementById(`${first.id}-${first.answer[0]}`) as HTMLInputElement
    await user.click(answer)
    scrollY = 1600
    await user.click(viewButton('Passage'))
    expect(scrollY).toBe(900)
    expect(passagePanel()).toBeVisible()

    scrollY = 1200
    await user.click(viewButton('Questions'))
    expect(scrollY).toBe(1600)
    expect(answer).toBeChecked()
    expect(screen.getByText('Answered 1 of 8')).toBeInTheDocument()

    await user.click(viewButton('Passage'))
    expect(scrollY).toBe(1200)
  })

  it('opens an unvisited view at the top of the layout, not deep in the other view', async () => {
    const user = userEvent.setup()
    render(<PracticePage set={set} />)
    const layout = passagePanel().parentElement!
    vi.spyOn(layout, 'getBoundingClientRect').mockImplementation(() => ({ top: 250 - scrollY }) as DOMRect)

    scrollY = 2000
    await user.click(viewButton('Questions'))
    expect(scrollY).toBe(250)

    await user.click(viewButton('Passage'))
    scrollY = 0
    await user.click(viewButton('Questions'))
    expect(scrollY).toBe(250)
  })

  it('shows evidence in the passage view and returns to the same filtered result', async () => {
    const user = userEvent.setup()
    render(<PracticePage set={set} />)

    scrollY = 700
    await user.click(viewButton('Questions'))
    await user.click(screen.getByRole('button', { name: 'Submit answers' }))
    await user.click(screen.getByRole('button', { name: 'Submit anyway' }))
    expect(screen.getByRole('heading', { name: 'Your result' })).toHaveFocus()
    expect(viewButton('Results')).toHaveAttribute('aria-pressed', 'true')

    const needsReview = screen.getByRole('button', { name: /Needs review/ })
    await user.click(needsReview)
    scrollY = 3000
    const show = screen.getByRole('button', { name: /^Show evidence for questions 7–8, option B/ })
    await user.click(show)

    expect(viewButton('Passage')).toHaveAttribute('aria-pressed', 'true')
    expect(questionPanel('Results')).not.toBeVisible()
    const mark = passagePanel().querySelector('mark')
    expect(mark).toBeVisible()
    expect(mark).toHaveFocus()

    await user.click(screen.getByRole('button', { name: 'Return to question' }))
    expect(viewButton('Results')).toHaveAttribute('aria-pressed', 'true')
    expect(questionPanel('Results')).toBeVisible()
    expect(show).toHaveFocus()
    expect(scrollY).toBe(3000)
    expect(needsReview).toHaveAttribute('aria-pressed', 'true')

    // Viewing evidence does not replace the reader's own place in the passage.
    await user.click(viewButton('Passage'))
    expect(scrollY).toBe(700)

    await user.click(viewButton('Results'))
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(viewButton('Questions')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getAllByRole('radio')[0]).toHaveFocus()
  })

  it('opens a saved review on the results view', () => {
    saveAttempt(savedAttempt)
    render(<AttemptReviewPage attemptId={savedAttempt.id} />)

    expect(viewButton('Results')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('heading', { name: 'Saved result' })).toBeVisible()
    expect(passagePanel()).not.toBeVisible()
    expect(screen.queryByRole('button', { name: 'Jump to saved result' })).not.toBeInTheDocument()
  })

  it('keeps the desktop split layout and shows the panel holding focus when narrowed', async () => {
    wide = true
    render(<PracticePage set={set} />)
    expect(screen.queryByRole('group', { name: 'Practice view' })).not.toBeInTheDocument()
    expect(passagePanel()).toBeVisible()
    expect(questionPanel()).toBeVisible()

    const radio = screen.getAllByRole('radio').at(-1)!
    const reveal = vi.fn()
    radio.scrollIntoView = reveal
    radio.focus()
    setWide(false)
    expect(viewButton('Questions')).toHaveAttribute('aria-pressed', 'true')
    expect(radio).toBeVisible()
    expect(radio).toHaveFocus()
    // The desktop panel scrolled internally; once it flows in the page, bring the focused control into view.
    expect(reveal).toHaveBeenCalledWith({ block: 'nearest', inline: 'nearest' })

    // Widening makes the panel scroll internally again, so keep the focused control in view there too.
    reveal.mockClear()
    setWide(true)
    expect(passagePanel()).toBeVisible()
    expect(radio).toHaveFocus()
    expect(reveal).toHaveBeenCalledWith({ block: 'nearest', inline: 'nearest' })
  })

  it('keeps focus on the shown panel when widening removes the focused switcher', async () => {
    const user = userEvent.setup()
    render(<PracticePage set={set} />)

    await user.click(viewButton('Questions'))
    setWide(true)
    expect(screen.queryByRole('group', { name: 'Practice view' })).not.toBeInTheDocument()
    expect(questionPanel()).toHaveFocus()

    setWide(false)
    await user.click(viewButton('Passage'))
    setWide(true)
    expect(passagePanel()).toHaveFocus()
  })

  it('ends an evidence detour when the reader switches back to results', async () => {
    const user = userEvent.setup()
    render(<PracticePage set={set} />)

    scrollY = 700
    await user.click(viewButton('Questions'))
    await user.click(screen.getByRole('button', { name: 'Submit answers' }))
    await user.click(screen.getByRole('button', { name: 'Submit anyway' }))
    const needsReview = screen.getByRole('button', { name: /Needs review/ })
    await user.click(needsReview)
    scrollY = 3000
    await user.click(screen.getByRole('button', { name: /^Show evidence for questions 7–8, option B/ }))
    expect(passagePanel().querySelector('mark')).toHaveFocus()

    scrollY = 1100
    await user.click(viewButton('Results'))
    expect(scrollY).toBe(3000)
    expect(viewButton('Results')).toHaveFocus()
    expect(needsReview).toHaveAttribute('aria-pressed', 'true')

    await user.click(viewButton('Passage'))
    expect(scrollY).toBe(700)
    expect(viewButton('Passage')).toHaveFocus()
    expect(passagePanel().querySelector('mark')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Return to question' })).not.toBeInTheDocument()
  })

  it('keeps a deliberately visited passage position when evidence was left open across the breakpoint', async () => {
    const user = userEvent.setup()
    wide = true
    render(<PracticePage set={set} />)
    await user.click(screen.getByRole('button', { name: 'Submit answers' }))
    await user.click(screen.getByRole('button', { name: 'Submit anyway' }))
    await user.click(screen.getAllByRole('button', { name: /^Show evidence/ })[0])
    screen.getByRole('button', { name: /Needs review/ }).focus()
    setWide(false)
    expect(viewButton('Results')).toHaveAttribute('aria-pressed', 'true')

    await user.click(viewButton('Passage'))
    scrollY = 2000
    await user.click(viewButton('Results'))
    await user.click(viewButton('Passage'))
    expect(scrollY).toBe(2000)
    expect(passagePanel().querySelector('mark')).not.toBeInTheDocument()
  })

  it('lets keyboard users return to the switcher from the end of a long exercise', async () => {
    const user = userEvent.setup()
    render(<PracticePage set={set} />)
    await user.click(viewButton('Questions'))

    screen.getByRole('button', { name: 'Submit answers' }).focus()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Back to view switcher' })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(viewButton('Questions')).toHaveFocus()

    await user.keyboard('{Shift>}{Tab}{/Shift}{Enter}')
    expect(viewButton('Passage')).toHaveAttribute('aria-pressed', 'true')
    expect(passagePanel()).toBeVisible()
  })

  it('does not move focus or scroll when a saved review mounts under StrictMode', () => {
    saveAttempt(savedAttempt)
    scrollY = 400
    render(
      <StrictMode>
        <AttemptReviewPage attemptId={savedAttempt.id} />
      </StrictMode>,
    )
    expect(viewButton('Results')).toHaveAttribute('aria-pressed', 'true')
    expect(document.body).toHaveFocus()
    expect(window.scrollTo).not.toHaveBeenCalled()
  })
})
