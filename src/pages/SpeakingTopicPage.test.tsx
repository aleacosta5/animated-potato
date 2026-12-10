import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { findSpeakingTopic } from '../content/speaking'
import { SpeakingTopicPage } from './SpeakingTopicPage'

const cueCard = findSpeakingTopic('p2-new-skill')!

describe('SpeakingTopicPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  const setup = () => {
    const user = userEvent.setup()
    render(<SpeakingTopicPage topic={cueCard} />)
    return { user, button: screen.getByRole('button', { name: 'Start 1-minute preparation' }) }
  }

  it('runs preparation then the talk, announcing each phase and keeping focus on one button', async () => {
    const { user, button } = setup()
    expect(screen.getByText('Describe a skill you learned as an adult.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Part 3: Discussion' })).toBeInTheDocument()

    await user.click(button)
    expect(screen.getByRole('status')).toHaveTextContent('Preparation started')
    expect(screen.getByRole('timer')).toHaveTextContent('Preparation: 1:00')
    expect(button).toHaveAccessibleName('Start speaking now')
    expect(button).toHaveFocus()

    act(() => vi.advanceTimersByTime(15_000))
    expect(screen.getByRole('timer')).toHaveTextContent('Preparation: 0:45')

    act(() => vi.advanceTimersByTime(45_000))
    expect(screen.getByRole('status')).toHaveTextContent('Start speaking now')
    expect(screen.getByRole('timer')).toHaveTextContent('Speaking: 2:00')
    expect(button).toHaveAccessibleName('Finish talk')
    expect(button).toHaveFocus()

    act(() => vi.advanceTimersByTime(120_000))
    expect(screen.getByRole('status')).toHaveTextContent('Time is up')
    expect(screen.queryByRole('timer')).not.toBeInTheDocument()
    expect(button).toHaveAccessibleName('Practise again')
    expect(button).toHaveFocus()
  })

  it('lets the learner skip the rest of preparation and finish the talk early', async () => {
    const { user, button } = setup()
    await user.click(button)
    act(() => vi.advanceTimersByTime(20_000))

    await user.click(button)
    expect(screen.getByRole('timer')).toHaveTextContent('Speaking: 2:00')
    await user.click(button)
    expect(screen.getByRole('status')).toHaveTextContent('Time is up')

    await user.click(button)
    expect(screen.getByRole('timer')).toHaveTextContent('Preparation: 1:00')
  })

  it('keeps the original schedule when interval callbacks are delayed', async () => {
    const { user, button } = setup()
    await user.click(button)
    const startedAt = Date.now()

    // Jump the clock without running the intervening callbacks, as a throttled background tab would.
    vi.setSystemTime(startedAt + 90_000)
    act(() => vi.advanceTimersByTime(250))
    expect(screen.getByRole('timer')).toHaveTextContent('Speaking: 1:30')

    vi.setSystemTime(startedAt + 240_000)
    act(() => vi.advanceTimersByTime(250))
    expect(screen.getByRole('status')).toHaveTextContent('Time is up')
    expect(screen.queryByRole('timer')).not.toBeInTheDocument()
  })

  it('finishes immediately when both phases elapse before a delayed callback', async () => {
    const { user, button } = setup()
    await user.click(button)

    vi.setSystemTime(Date.now() + 240_000)
    act(() => vi.advanceTimersByTime(250))
    expect(screen.getByRole('status')).toHaveTextContent('Time is up')
    expect(button).toHaveAccessibleName('Practise again')
  })

  it('clears the countdown interval when the page is closed', async () => {
    const user = userEvent.setup()
    const page = render(<SpeakingTopicPage topic={cueCard} />)
    await user.click(screen.getByRole('button', { name: 'Start 1-minute preparation' }))
    expect(vi.getTimerCount()).toBeGreaterThan(0)

    page.unmount()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('lists Part 1 questions without a timer', () => {
    const topic = findSpeakingTopic('p1-hometown')!
    render(<SpeakingTopicPage topic={topic} />)
    expect(screen.getAllByRole('listitem')).toHaveLength(topic.part === 1 ? topic.questions.length : 0)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
