import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { readAttempts } from '../attempts'
import { findPracticeSet } from '../content'
import { PracticePage } from './PracticePage'

const set = findPracticeSet('community-centre-notices')!

beforeAll(() => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
})

describe('PracticePage', () => {
  it('limits Choose TWO selections and gives partial credit', async () => {
    const user = userEvent.setup()
    render(<PracticePage set={set} />)

    const chooseTwo = screen.getByRole('group', { name: /Questions 7–8/ })
    const checkbox = (letter: string) => within(chooseTwo).getByRole('checkbox', { name: new RegExp(`^${letter}`) })

    await user.click(checkbox('B'))
    expect(screen.getByText('Answered 1 of 8')).toBeInTheDocument()
    await user.click(checkbox('A'))
    expect(checkbox('E')).toBeDisabled()
    expect(screen.getByText('Answered 2 of 8')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Submit answers' }))
    expect(screen.getByRole('alert')).toHaveTextContent('You have 6 unanswered questions')
    expect(screen.getByRole('button', { name: 'Submit anyway' })).toHaveFocus()
    expect(readAttempts()).toEqual([])

    await user.click(screen.getByRole('button', { name: 'Keep working' }))
    expect(screen.getAllByRole('radio')[0]).toHaveFocus()

    await user.click(screen.getByRole('button', { name: 'Submit answers' }))
    await user.click(screen.getByRole('button', { name: 'Submit anyway' }))
    expect(screen.getByText('1 / 8')).toBeInTheDocument()
    expect(screen.getByText('◐ Partly correct: 1 of 2 marks')).toBeInTheDocument()
    expect(screen.getAllByText('– Not answered')).toHaveLength(6)
    expect(readAttempts()).toMatchObject([{ setId: set.id, earnedMarks: 1, maxMarks: 8 }])
  })

  it('submits without confirmation when every question is answered', async () => {
    const user = userEvent.setup()
    render(<PracticePage set={set} />)

    for (const group of set.questionGroups) {
      for (const item of group.items) {
        const fieldset = screen.getByRole('group', { name: new RegExp(item.prompt.slice(0, 20)) })
        for (const answer of item.answer) {
          const role = group.type === 'multi-choice' ? 'checkbox' : 'radio'
          await user.click(within(fieldset).getByRole(role, { name: new RegExp(`^${answer}`) }))
        }
      }
    }

    await user.click(screen.getByRole('button', { name: 'Submit answers' }))
    expect(screen.getByText('8 / 8')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Your result' })).toHaveFocus()

    await user.click(screen.getByRole('button', { name: /Try again/ }))
    expect(screen.getAllByRole('radio')[0]).toHaveFocus()
  })

  it('returns focus to the first unanswered question after Keep working', async () => {
    const user = userEvent.setup()
    render(<PracticePage set={set} />)

    for (const group of set.questionGroups.filter((candidate) => candidate.type === 'single-choice')) {
      for (const item of group.items) {
        await user.click(document.getElementById(`${item.id}-${item.answer[0]}`)!)
      }
    }

    await user.click(screen.getByRole('button', { name: 'Submit answers' }))
    await user.click(screen.getByRole('button', { name: 'Keep working' }))
    const chooseTwo = screen.getByRole('group', { name: /Questions 7–8/ })
    expect(within(chooseTwo).getAllByRole('checkbox')[0]).toHaveFocus()
  })

  it('shows a save error without blocking results when browser storage is unavailable', async () => {
    const user = userEvent.setup()
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError')
    })
    render(<PracticePage set={set} />)

    await user.click(screen.getByRole('button', { name: 'Submit answers' }))
    await user.click(screen.getByRole('button', { name: 'Submit anyway' }))

    expect(screen.getByText('0 / 8')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('this attempt could not be saved')
    setItem.mockRestore()
  })

  it('does not move focus when mounted under StrictMode', () => {
    render(
      <StrictMode>
        <PracticePage set={set} />
      </StrictMode>,
    )
    expect(document.body).toHaveFocus()
  })
})
