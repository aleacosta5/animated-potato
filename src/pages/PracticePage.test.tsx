import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { readAttempts } from '../attempts'
import { findPracticeSet } from '../content'
import { PracticePage } from './PracticePage'

const set = findPracticeSet('community-centre-notices')!
const itemCount = set.questionGroups.reduce((count, group) => count + group.items.length, 0)

beforeAll(() => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
})

describe('PracticePage', () => {
  it('limits Choose TWO selections and gives partial credit', async () => {
    const user = userEvent.setup()
    const practiceSet = structuredClone(set)
    const chooseTwoItem = practiceSet.questionGroups.find((group) => group.type === 'multi-choice')!.items[0]
    const paragraphs = practiceSet.stimulus.passages.flatMap((passage) => passage.paragraphs)
    const firstEvidence = chooseTwoItem.evidence[0]
    const firstParagraph = paragraphs.find((paragraph) => paragraph.id === firstEvidence.paragraphId)!
    const firstQuote = '“All course materials” are\u00a0  included in the student’s fee.'
    firstParagraph.text = firstParagraph.text.replace(firstEvidence.quote, firstQuote)
    firstEvidence.quote = '"All course materials" are included in the student\'s fee.'
    paragraphs[0].text += ` ${firstQuote}` // An earlier match in a different paragraph must not be used.
    render(<PracticePage set={practiceSet} />)

    const passages = screen.getByRole('region', { name: 'Reading passages' })
    expect(screen.queryByRole('button', { name: /Show evidence/ })).not.toBeInTheDocument()
    expect(passages.querySelector('mark')).not.toBeInTheDocument()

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

    const needsReview = screen.getByRole('button', { name: 'Needs review (8)' })
    await user.click(needsReview)
    expect(screen.getByRole('status')).toHaveTextContent('Showing 8 of 8 questions')
    expect(screen.getByRole('heading', { name: /^Questions 7–8 ◐ Partly correct: 1 of 2 marks$/ })).toBeInTheDocument()
    expect(screen.getByText(chooseTwoItem.explanation)).toBeInTheDocument()
    for (const [index, evidence] of chooseTwoItem.evidence.entries()) {
      expect(screen.getByText(`“${evidence.quote}”`)).toBeInTheDocument()
      const show = screen.getByRole('button', { name: new RegExp(`^Show evidence for questions 7–8, option ${evidence.supports}`) })
      show.focus()
      await user.keyboard('{Enter}')

      const highlight = passages.querySelector('mark')
      expect(highlight?.textContent).toBe(index === 0 ? firstQuote : evidence.quote)
      expect(highlight?.parentElement?.textContent).toBe(paragraphs.find((paragraph) => paragraph.id === evidence.paragraphId)!.text)
      expect(highlight).toHaveFocus()
      await user.tab()
      expect(screen.getByRole('button', { name: 'Return to question' })).toHaveFocus()
      await user.keyboard('{Enter}')

      expect(show).toHaveFocus()
      expect(passages.querySelector('mark')).not.toBeInTheDocument()
      expect(needsReview).toHaveAttribute('aria-pressed', 'true')
    }

    await user.click(screen.getByRole('button', { name: /^Show evidence for questions 7–8, option B/ }))
    expect(passages.querySelector('mark')).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(screen.getAllByRole('radio')[0]).toHaveFocus()
    expect(passages.querySelector('mark')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Show evidence|Return to question/ })).not.toBeInTheDocument()
  })

  it('filters new results to questions needing review and can switch back to all questions', async () => {
    const user = userEvent.setup()
    render(<PracticePage set={set} />)

    const [first, second] = set.questionGroups[0].items
    await user.click(document.getElementById(`${first.id}-${first.answer[0]}`)!)
    const wrong = second.answer[0] === 'A' ? 'B' : 'A'
    await user.click(document.getElementById(`${second.id}-${wrong}`)!)
    await user.click(screen.getByRole('button', { name: 'Submit answers' }))
    await user.click(screen.getByRole('button', { name: 'Submit anyway' }))

    const list = () => within(document.getElementById('review-list')!).getAllByRole('listitem')
    const all = screen.getByRole('button', { name: 'All questions (8)' })
    const needsReview = screen.getByRole('button', { name: 'Needs review (7)' })
    expect(all).toHaveAttribute('aria-pressed', 'true')
    expect(list()).toHaveLength(itemCount)

    await user.click(needsReview)
    expect(needsReview).toHaveAttribute('aria-pressed', 'true')
    expect(needsReview).toHaveFocus()
    expect(screen.getByRole('status')).toHaveTextContent('Showing 7 of 8 questions')
    expect(screen.queryByText(first.explanation)).not.toBeInTheDocument()
    expect(screen.getByText('✗ Incorrect')).toBeInTheDocument()
    expect(screen.getByText(second.explanation)).toBeInTheDocument()
    expect(screen.getByText('1 / 8')).toBeInTheDocument()
    expect(list()).toHaveLength(itemCount - 1)

    await user.click(all)
    expect(all).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText(first.explanation)).toBeInTheDocument()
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
    expect(screen.queryByRole('button', { name: /Needs review/ })).not.toBeInTheDocument()
    expect(screen.getByText('Every question is correct.')).toBeInTheDocument()
    expect(screen.getAllByText('✓ Correct')).toHaveLength(itemCount)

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

  it('reviews and saves a mixed attempt, treating whitespace-only text as unanswered', async () => {
    const user = userEvent.setup()
    const mixed = findPracticeSet('tool-library-returns')!
    render(<PracticePage set={mixed} />)

    for (const [index, label] of ['True', 'False', 'Not Given'].entries()) {
      const question = screen.getByRole('group', { name: new RegExp(`^Question ${index + 1}`) })
      await user.click(within(question).getByRole('radio', { name: label }))
    }

    const firstText = screen.getByRole('textbox', { name: /^Question 4/ })
    expect(firstText).toHaveAccessibleDescription('No more than 2 words.')
    await user.type(firstText, '   ')
    expect(screen.getByText('Answered 3 of 6')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Submit answers' }))
    await user.click(screen.getByRole('button', { name: 'Keep working' }))
    expect(firstText).toHaveFocus()

    await user.clear(firstText)
    await user.type(firstText, 'RETURNS   TRAY')
    await user.type(screen.getByRole('textbox', { name: /^Question 5/ }), 'the red tag')
    await user.type(screen.getByRole('textbox', { name: /^Question 6/ }), '   ')
    expect(screen.getByText('Answered 5 of 6')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Submit answers' }))
    await user.click(screen.getByRole('button', { name: 'Submit anyway' }))
    expect(screen.getByRole('heading', { name: 'Your result' })).toHaveFocus()
    expect(screen.getByText('4 / 6')).toBeInTheDocument()
    expect(screen.getByText('True / False / Not Given: 3 / 3')).toBeInTheDocument()
    expect(screen.getByText('Sentence completion: 1 / 3')).toBeInTheDocument()
    expect(screen.getByText('Your answer exceeds the word limit.')).toBeInTheDocument()
    expect(screen.getByText('the red tag', { exact: true })).toBeInTheDocument()
    expect(readAttempts().map(({ responses }) => responses)).toEqual([{
      'q1-scan-separately': ['A'],
      'q2-check-before-closing': ['B'],
      'q3-reminder-email': ['C'],
      'q4-waiting-area': 'RETURNS   TRAY',
      'q5-damage-marker': 'the red tag',
    }])

    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(screen.getByRole('textbox', { name: /^Question 4/ })).toHaveValue('')
    expect(screen.getAllByRole('radio')[0]).toHaveFocus()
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
