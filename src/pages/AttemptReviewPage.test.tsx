import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { attemptStoragePrefix, clearAttempts, readAttempts, saveAttempt, type Attempt } from '../attempts'
import { findPracticeSet } from '../content'
import { hrefs } from '../router'
import { scoreSet } from '../scoring'
import { AttemptReviewPage } from './AttemptReviewPage'

const mixedSet = findPracticeSet('tool-library-returns')!
const choiceSet = findPracticeSet('community-centre-notices')!

function makeAttempt(set = mixedSet, responses: Attempt['responses'] = {}, overrides: Partial<Attempt> = {}): Attempt {
  const result = scoreSet(set, responses)
  return {
    id: '00000000-0000-4000-8000-000000000010',
    setId: set.id,
    setTitle: set.title,
    setVersion: set.version,
    section: set.section,
    completedAt: '2026-12-01T10:00:00.000Z',
    earnedMarks: result.earnedMarks,
    maxMarks: result.maxMarks,
    responses,
    ...overrides,
  }
}

beforeEach(() => {
  window.localStorage.clear()
})

describe('AttemptReviewPage', () => {
  it('reconstructs saved answers, marks, explanations, and evidence without creating a new attempt', () => {
    const attempt = makeAttempt(mixedSet, {
      'q1-scan-separately': ['A'],
      'q2-check-before-closing': ['B'],
      'q3-reminder-email': ['C'],
      'q4-waiting-area': 'RETURNS TRAY',
      'q5-damage-marker': 'the red tag',
    })
    saveAttempt(attempt)

    render(<AttemptReviewPage attemptId={attempt.id} />)

    expect(screen.getByRole('heading', { level: 1, name: mixedSet.title })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Saved result' })).toBeInTheDocument()
    expect(screen.getByText('4 / 6')).toBeInTheDocument()
    expect(screen.getByText('True / False / Not Given: 3 / 3')).toBeInTheDocument()
    expect(screen.getByText('Sentence completion: 1 / 3')).toBeInTheDocument()
    expect(screen.getByText('RETURNS TRAY', { exact: true })).toBeInTheDocument()
    expect(screen.getByText('the red tag', { exact: true })).toBeInTheDocument()
    expect(screen.getByText('Your answer exceeds the word limit.')).toBeInTheDocument()
    expect(screen.getByText(mixedSet.questionGroups[0].items[0].explanation)).toBeInTheDocument()
    expect(screen.getByText(`“${mixedSet.questionGroups[0].items[0].evidence[0].quote}”`)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Practice this set again' })).toHaveAttribute(
      'href',
      hrefs.practice(mixedSet.id),
    )
    expect(readAttempts()).toEqual([attempt])
  })

  it('filters a saved review and returns to the same filtered question after showing evidence', async () => {
    const user = userEvent.setup()
    const attempt = makeAttempt(mixedSet, {
      'q1-scan-separately': ['A'],
      'q2-check-before-closing': ['B'],
      'q3-reminder-email': ['C'],
      'q4-waiting-area': 'RETURNS TRAY',
      'q5-damage-marker': 'the red tag',
    })
    saveAttempt(attempt)
    render(<AttemptReviewPage attemptId={attempt.id} />)

    const needsReview = screen.getByRole('button', { name: 'Needs review (2)' })
    await user.click(needsReview)
    expect(screen.getByRole('status')).toHaveTextContent('Showing 2 of 6 questions')
    expect(screen.queryByText('✓ Correct')).not.toBeInTheDocument()
    expect(screen.getByText('✗ Incorrect')).toBeInTheDocument()
    expect(screen.getByText('– Not answered')).toBeInTheDocument()
    expect(screen.getByText('Your answer exceeds the word limit.')).toBeInTheDocument()
    expect(screen.getByText('4 / 6')).toBeInTheDocument()
    expect(screen.getByText('Sentence completion: 1 / 3')).toBeInTheDocument()

    const show = screen.getByRole('button', { name: 'Show evidence for question 6' })
    const passages = screen.getByRole('region', { name: 'Reading passages' })
    const quote = mixedSet.questionGroups[1].items[2].evidence[0].quote
    await user.click(show)
    const highlight = passages.querySelector('mark')
    expect(highlight).toHaveTextContent(quote)
    expect(highlight).toHaveFocus()

    await user.click(screen.getByRole('button', { name: 'Return to question' }))
    expect(show).toHaveFocus()
    expect(passages.querySelector('mark')).not.toBeInTheDocument()
    expect(needsReview).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByText('✓ Correct')).not.toBeInTheDocument()
    expect(readAttempts()).toEqual([attempt])

    await user.click(screen.getByRole('button', { name: 'All questions (6)' }))
    expect(screen.getAllByText('✓ Correct')).toHaveLength(4)
  })

  it('shows every question when a filtered saved review refreshes to a perfect result', async () => {
    const user = userEvent.setup()
    const attempt = makeAttempt(mixedSet, { 'q4-waiting-area': 'front desk' })
    saveAttempt(attempt)
    render(<AttemptReviewPage attemptId={attempt.id} />)
    await user.click(screen.getByRole('button', { name: /Needs review/ }))

    const perfect = Object.fromEntries(
      mixedSet.questionGroups.flatMap((group) =>
        group.items.map((item) => [item.id, 'maxWords' in item ? item.answer[0] : item.answer]),
      ),
    )
    saveAttempt(makeAttempt(mixedSet, perfect))
    act(() => window.dispatchEvent(new Event('storage')))

    await waitFor(() => expect(screen.getByText('6 / 6')).toBeInTheDocument())
    expect(screen.getAllByText('✓ Correct')).toHaveLength(6)
    expect(screen.getByText('Every question is correct.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Needs review/ })).not.toBeInTheDocument()
    expect(screen.getByText(mixedSet.questionGroups[0].items[0].explanation)).toBeInTheDocument()
    expect(screen.getByText(`“${mixedSet.questionGroups[0].items[0].evidence[0].quote}”`)).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: mixedSet.title })).toHaveFocus()
  })

  it('resets the evidence and filter only when a refreshed attempt changes practice sets', async () => {
    const user = userEvent.setup()
    const attempt = makeAttempt(choiceSet)
    const replacement = findPracticeSet('museum-staff-notices')!
    saveAttempt(attempt)
    render(<AttemptReviewPage attemptId={attempt.id} />)

    await user.click(screen.getByRole('button', { name: /Needs review/ }))
    await user.click(screen.getByRole('button', { name: /^Show evidence for questions 7–8, option B/ }))
    const passages = () => screen.getByRole('region', { name: 'Reading passages' })
    const highlight = passages().querySelector('mark')
    await user.tab()
    expect(screen.getByRole('button', { name: 'Return to question' })).toHaveFocus()

    const firstItem = choiceSet.questionGroups[0].items[0]
    saveAttempt(makeAttempt(choiceSet, { [firstItem.id]: firstItem.answer }))
    act(() => window.dispatchEvent(new Event('storage')))
    await waitFor(() => expect(screen.getByText('1 / 8')).toBeInTheDocument())
    expect(highlight).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Needs review/ })).toHaveAttribute('aria-pressed', 'true')

    saveAttempt(makeAttempt(replacement))
    act(() => window.dispatchEvent(new Event('storage')))
    const heading = await screen.findByRole('heading', { level: 1, name: replacement.title })
    expect(heading).toHaveFocus()
    expect(screen.getByRole('button', { name: /All questions/ })).toHaveAttribute('aria-pressed', 'true')
    expect(passages().querySelector('mark')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Return to question' })).not.toBeInTheDocument()

    const show = screen.getByRole('button', { name: 'Show evidence for question 1' })
    await user.click(show)
    expect(passages().querySelector('mark')).toHaveTextContent(replacement.questionGroups[0].items[0].evidence[0].quote)
    await user.click(screen.getByRole('button', { name: 'Return to question' }))
    expect(show).toHaveFocus()
  })

  it('keeps saved marks visible and explains when the practice set is missing', () => {
    const attempt = makeAttempt(choiceSet, {}, { setId: 'retired-set', setTitle: 'Retired Notices', earnedMarks: 5, maxMarks: 8 })
    saveAttempt(attempt)

    render(<AttemptReviewPage attemptId={attempt.id} />)

    expect(screen.getByRole('heading', { level: 1, name: 'Retired Notices' })).toBeInTheDocument()
    expect(screen.getByText('5 / 8')).toBeInTheDocument()
    expect(screen.getByText(/no longer included in the app/i)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Practice/i })).not.toBeInTheDocument()
    expect(readAttempts()).toEqual([attempt])
  })

  it('keeps saved marks visible and explains when the practice set version changed', () => {
    const attempt = makeAttempt(choiceSet, {}, { setVersion: choiceSet.version + 1, earnedMarks: 6, maxMarks: 8 })
    saveAttempt(attempt)

    render(<AttemptReviewPage attemptId={attempt.id} />)

    expect(screen.getByRole('heading', { level: 1, name: choiceSet.title })).toBeInTheDocument()
    expect(screen.getByText('6 / 8')).toBeInTheDocument()
    expect(screen.getByText(/requires the same practice set version/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Practice current set' })).toHaveAttribute(
      'href',
      hrefs.practice(choiceSet.id),
    )
    expect(readAttempts()).toEqual([attempt])
  })

  it('keeps saved marks visible and explains when saved scores are inconsistent with responses', () => {
    const attempt = makeAttempt(choiceSet, {}, { earnedMarks: 7, maxMarks: 8 })
    saveAttempt(attempt)

    render(<AttemptReviewPage attemptId={attempt.id} />)

    expect(screen.getByRole('heading', { level: 1, name: choiceSet.title })).toBeInTheDocument()
    expect(screen.getByText('7 / 8')).toBeInTheDocument()
    expect(screen.getByText(/do not match the saved score or questions/i)).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 2, name: 'Saved result' })).not.toBeInTheDocument()
    expect(readAttempts()).toEqual([attempt])
  })

  it('shows a not-found state when the attempt is missing and updates if cleared in another tab', async () => {
    const attempt = makeAttempt(choiceSet, {})
    saveAttempt(attempt)

    render(<AttemptReviewPage attemptId={attempt.id} />)
    expect(screen.getByRole('heading', { level: 2, name: 'Saved result' })).toBeInTheDocument()
    screen.getByRole('button', { name: 'Large' }).focus()

    clearAttempts()
    act(() => window.dispatchEvent(new Event('storage')))

    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 1, name: 'Saved attempt not found' })).toHaveFocus(),
    )
  })

  it('shows a storage error when the saved attempt record is invalid', () => {
    const id = '00000000-0000-4000-8000-000000000011'
    window.localStorage.setItem(`${attemptStoragePrefix}${id}`, '{')

    render(<AttemptReviewPage attemptId={id} />)

    expect(screen.getByRole('heading', { level: 1, name: 'Saved attempt unavailable' })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('not valid JSON')
  })
})
