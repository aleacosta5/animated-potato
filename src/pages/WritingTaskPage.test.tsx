import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { countWords, findWritingTask } from '../content/writing'
import { WritingTaskPage } from './WritingTaskPage'

describe('WritingTaskPage', () => {
  it('shows the prompt first and reveals the model answer with notes on request', async () => {
    const user = userEvent.setup()
    const task = findWritingTask('missing-desk-parts')!
    render(<WritingTaskPage task={task} />)

    expect(screen.getByRole('heading', { name: 'Prompt' })).toBeInTheDocument()
    expect(screen.getByText('describe the problems')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Model answer' })).not.toBeInTheDocument()

    const toggle = screen.getByRole('button', { name: 'Show model answer' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await user.click(toggle)

    expect(toggle).toHaveAccessibleName('Hide model answer')
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(toggle).toHaveFocus()
    expect(screen.getByRole('heading', { name: 'Model answer' })).toBeInTheDocument()
    expect(screen.getByText(`${countWords(task.modelAnswer)} words`)).toBeInTheDocument()
    expect(screen.getByText('Task achievement')).toBeInTheDocument()
    expect(screen.getByText('Grammatical range and accuracy')).toBeInTheDocument()

    await user.click(toggle)
    expect(screen.queryByRole('heading', { name: 'Model answer' })).not.toBeInTheDocument()
  })

  it('labels the first criterion as Task response for essays', async () => {
    const user = userEvent.setup()
    render(<WritingTaskPage task={findWritingTask('pocket-money')!} />)
    await user.click(screen.getByRole('button', { name: 'Show model answer' }))
    expect(screen.getByText('Task response')).toBeInTheDocument()
  })
})
