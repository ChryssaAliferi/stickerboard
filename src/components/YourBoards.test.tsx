import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { YourBoardsList } from './YourBoards'
import type { MyBoard } from '../lib/boards'

const NOW = new Date('2026-12-18T12:00:00Z')

function board(partial: Partial<MyBoard> = {}): MyBoard {
  return {
    board_id: 'b1',
    slug: 'q4-retro-abc123',
    name: 'Q4 Retro',
    is_locked: false,
    role: 'user',
    joined_at: '2026-12-01T00:00:00Z',
    last_seen_at: '2026-12-18T10:00:00Z',
    ...partial,
  }
}

function renderList(
  boards: MyBoard[],
  handlers: { onCopy?: () => void; onLeave?: () => void } = {},
) {
  const onCopy = handlers.onCopy ?? vi.fn()
  const onLeave = handlers.onLeave ?? vi.fn()
  render(
    <MemoryRouter>
      <YourBoardsList
        boards={boards}
        onCopy={onCopy}
        onLeave={onLeave}
        now={NOW}
      />
    </MemoryRouter>,
  )
  return { onCopy, onLeave }
}

describe('YourBoardsList', () => {
  it('shows an empty state that says the list is per browser', () => {
    renderList([])
    expect(
      screen.getByRole('heading', { name: 'Your boards' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/saved in this browser/i)).toBeInTheDocument()
  })

  it('renders each board with a link, role, and last visit', () => {
    renderList([
      board(),
      board({ board_id: 'b2', slug: 'ideas', name: 'Ideas', role: 'admin' }),
    ])
    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(2)

    const first = within(items[0])
    expect(first.getByRole('link', { name: 'Q4 Retro' })).toHaveAttribute(
      'href',
      '/b/q4-retro-abc123',
    )
    expect(first.getByText('Member')).toBeInTheDocument()
    expect(first.getByText('Last visit 2h ago')).toBeInTheDocument()

    expect(within(items[1]).getByText('Admin')).toBeInTheDocument()
  })

  it('shows the locked state only for locked boards', () => {
    renderList([
      board(),
      board({ board_id: 'b2', name: 'Frozen', is_locked: true }),
    ])
    const items = screen.getAllByRole('listitem')
    expect(within(items[0]).queryByText('Locked')).not.toBeInTheDocument()
    expect(within(items[1]).getByText('Locked')).toBeInTheDocument()
  })

  it('calls onCopy with the board when the copy button is clicked', async () => {
    const b = board()
    const { onCopy } = renderList([b])
    await userEvent.click(
      screen.getByRole('button', { name: 'Copy link to Q4 Retro' }),
    )
    expect(onCopy).toHaveBeenCalledWith(b)
  })

  it('asks for confirmation before removing a board', async () => {
    const b = board()
    const { onLeave } = renderList([b])
    await userEvent.click(
      screen.getByRole('button', { name: 'Remove Q4 Retro from my boards' }),
    )
    expect(onLeave).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onLeave).not.toHaveBeenCalled()

    await userEvent.click(
      screen.getByRole('button', { name: 'Remove Q4 Retro from my boards' }),
    )
    await userEvent.click(screen.getByRole('button', { name: 'Remove' }))
    expect(onLeave).toHaveBeenCalledWith(b)
  })
})
