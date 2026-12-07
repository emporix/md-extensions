/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'

import HeaderSection from './HeaderSection'

const CurrentPath = () => {
  const location = useLocation()
  return <span data-testid="path">{location.pathname}</span>
}

const renderAt = (entry: string) =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route
          path="*"
          element={
            <>
              <HeaderSection title="Customer" backTo="/" />
              <CurrentPath />
            </>
          }
        />
      </Routes>
    </MemoryRouter>
  )

/** Captures full navigations, which jsdom cannot perform. */
const stubAssign = () => {
  const original = window.location
  const assign = vi.fn()
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: { ...original, assign },
  })
  return {
    assign,
    restore: () =>
      Object.defineProperty(window, 'location', {
        configurable: true,
        value: original,
      }),
  }
}

afterEach(() => {
  cleanup()
})

describe('HeaderSection', () => {
  it('goes back to the screen of another module named in backTo', () => {
    const location = stubAssign()
    try {
      renderAt(
        `/c1?backTo=${encodeURIComponent('/apps/management/returns#/add')}`
      )
      fireEvent.click(screen.getByRole('button'))

      expect(location.assign).toHaveBeenCalledWith(
        '/apps/management/returns#/add'
      )
    } finally {
      location.restore()
    }
  })

  it('stays in this remote for a backTo route of its own', () => {
    const location = stubAssign()
    try {
      renderAt(`/c1?backTo=${encodeURIComponent('/c2')}`)
      fireEvent.click(screen.getByRole('button'))

      expect(location.assign).not.toHaveBeenCalled()
      expect(screen.getByTestId('path').textContent).toBe('/c2')
    } finally {
      location.restore()
    }
  })

  it('ignores another site named in backTo and goes back as usual', () => {
    const location = stubAssign()
    try {
      renderAt(`/c1?backTo=${encodeURIComponent('https://example.com/#/x')}`)
      fireEvent.click(screen.getByRole('button'))

      expect(location.assign).not.toHaveBeenCalled()
      expect(screen.getByTestId('path').textContent).toBe('/')
    } finally {
      location.restore()
    }
  })
})
