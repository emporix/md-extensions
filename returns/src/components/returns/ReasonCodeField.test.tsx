/** @vitest-environment jsdom */
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'

import i18n from '../../translations/i18n'
import ReasonCodeField from './ReasonCodeField'
import type { ReturnReason } from '../../models/Returns.model'

const reasons: ReturnReason[] = [
  { code: 'DAMAGED', name: { en: 'Damaged item', de: 'Beschädigte Ware' } },
  { code: 'WRONG_ITEM', name: { en: 'Wrong item', de: 'Falscher Artikel' } },
]

/** Holds the code like the return form does. */
const Field = ({
  initial = '',
  readOnly = false,
  list = reasons,
  onChange,
}: {
  readonly initial?: string
  readonly readOnly?: boolean
  readonly list?: ReturnReason[]
  readonly onChange: (code: string) => void
}) => {
  const [value, setValue] = useState(initial)
  return (
    <ReasonCodeField
      reasons={list}
      label="Reason code"
      value={value}
      readOnly={readOnly}
      data-testid="reason"
      onChange={(code) => {
        setValue(code)
        onChange(code)
      }}
    />
  )
}

const optionTexts = () =>
  within(screen.getByTestId('reason-panel'))
    .getAllByRole('option')
    .map((option) => option.textContent)

beforeEach(async () => {
  await i18n.changeLanguage('en')
})

afterEach(() => {
  cleanup()
})

describe('ReasonCodeField', () => {
  it('is a text input when no reason list is configured', () => {
    const onChange = vi.fn()
    render(<Field list={[]} onChange={onChange} />)

    const input = screen.getByLabelText('Reason code') as HTMLInputElement
    fireEvent.change(input, { target: { value: 'R-17' } })

    expect(onChange).toHaveBeenLastCalledWith('R-17')
    expect(input.value).toBe('R-17')
  })

  it('keeps a read-only text code selectable', () => {
    render(<Field list={[]} initial="R-17" readOnly onChange={vi.fn()} />)

    const input = screen.getByLabelText('Reason code') as HTMLInputElement
    expect(input.value).toBe('R-17')
    expect(input.readOnly).toBe(true)
    expect(input.disabled).toBe(false)
  })

  it('offers the configured reasons by name and code, in order', () => {
    render(<Field onChange={vi.fn()} />)

    fireEvent.click(screen.getByTestId('reason-control'))

    expect(optionTexts()).toEqual([
      'DAMAGED - Damaged item',
      'WRONG_ITEM - Wrong item',
    ])
  })

  it('names the reasons in the UI language', async () => {
    await i18n.changeLanguage('de')
    render(<Field onChange={vi.fn()} />)

    fireEvent.click(screen.getByTestId('reason-control'))

    expect(optionTexts()).toEqual([
      'DAMAGED - Beschädigte Ware',
      'WRONG_ITEM - Falscher Artikel',
    ])
  })

  it('stores the code of the chosen reason', () => {
    const onChange = vi.fn()
    render(<Field onChange={onChange} />)

    fireEvent.click(screen.getByTestId('reason-control'))
    // CL Dropdown selects an option on mouse down.
    fireEvent.mouseDown(
      within(screen.getByTestId('reason-panel')).getByText(
        'WRONG_ITEM - Wrong item'
      )
    )

    expect(onChange).toHaveBeenLastCalledWith('WRONG_ITEM')
    expect(screen.getByTestId('reason-control').textContent).toContain(
      'WRONG_ITEM - Wrong item'
    )
  })

  it('clears the code to an empty value', () => {
    const onChange = vi.fn()
    render(<Field initial="DAMAGED" onChange={onChange} />)

    fireEvent.click(screen.getByTestId('reason-clear'))

    expect(onChange).toHaveBeenLastCalledWith('')
  })

  it('shows a stored code that is not on the list and keeps it as an option', () => {
    render(<Field initial="legacy-01" onChange={vi.fn()} />)

    expect(screen.getByTestId('reason-control').textContent).toContain(
      'legacy-01'
    )
    fireEvent.click(screen.getByTestId('reason-control'))
    expect(optionTexts()).toEqual([
      'DAMAGED - Damaged item',
      'WRONG_ITEM - Wrong item',
      'legacy-01',
    ])
  })

  it('cannot be changed when read-only', () => {
    const onChange = vi.fn()
    render(<Field initial="DAMAGED" readOnly onChange={onChange} />)

    fireEvent.click(screen.getByTestId('reason-control'))

    expect(screen.queryByTestId('reason-panel')).toBeNull()
    expect(onChange).not.toHaveBeenCalled()
  })
})
