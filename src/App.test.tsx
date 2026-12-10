import { act, render, screen } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import App from './App'
import { practiceSets } from './content'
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
})

describe('App navigation focus', () => {
  it('leaves focus alone on first load and focuses the new page heading after navigating', () => {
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

    navigate(hrefs.library)
    expect(screen.getByRole('heading', { level: 1, name: 'Reading practice sets' })).toHaveFocus()
  })
})
