import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DisplayNameDialog } from './DisplayNameDialog'

describe('DisplayNameDialog', () => {
  it('shows the board name as a heading', () => {
    render(<DisplayNameDialog boardName="Q2 Retro" onSubmit={vi.fn()} />)
    expect(
      screen.getByRole('heading', { level: 1, name: 'Q2 Retro' }),
    ).toBeInTheDocument()
  })

  it('disables the submit button while the input is empty', () => {
    render(<DisplayNameDialog boardName="X" onSubmit={vi.fn()} />)
    expect(screen.getByRole('button', { name: /join board/i })).toBeDisabled()
  })

  it('keeps submit disabled for whitespace-only input', async () => {
    const user = userEvent.setup()
    render(<DisplayNameDialog boardName="X" onSubmit={vi.fn()} />)
    await user.type(screen.getByRole('textbox'), '   ')
    expect(screen.getByRole('button', { name: /join board/i })).toBeDisabled()
  })

  it('enables submit once the user types a real name', async () => {
    const user = userEvent.setup()
    render(<DisplayNameDialog boardName="X" onSubmit={vi.fn()} />)
    await user.type(screen.getByRole('textbox'), 'Maya')
    expect(screen.getByRole('button', { name: /join board/i })).toBeEnabled()
  })

  it('passes the trimmed value to onSubmit when submitted', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(<DisplayNameDialog boardName="X" onSubmit={onSubmit} />)
    await user.type(screen.getByRole('textbox'), '   Diego   ')
    await user.click(screen.getByRole('button', { name: /join board/i }))
    expect(onSubmit).toHaveBeenCalledExactlyOnceWith('Diego')
  })

  it('respects the 40-character maxLength on input', () => {
    render(<DisplayNameDialog boardName="X" onSubmit={vi.fn()} />)
    expect(screen.getByRole('textbox')).toHaveAttribute('maxlength', '40')
  })
})
