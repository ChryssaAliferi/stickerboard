import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ReactionBar } from './ReactionBar'
import type { Reaction, ReactionType } from '../lib/reactions'

const ME = 'me-uid'
const SOMEONE_ELSE = 'them-uid'

function reaction(
  partial: Partial<Reaction> & { type: ReactionType; user_id: string },
): Reaction {
  return {
    id: `r-${Math.random().toString(36).slice(2)}`,
    board_id: 'b',
    sticker_id: 's',
    created_at: '2026-04-29T00:00:00Z',
    ...partial,
  }
}

describe('ReactionBar', () => {
  it('renders one button per reaction type with accessible labels', () => {
    render(
      <ReactionBar
        reactions={[]}
        currentUserId={ME}
        canReact
        onToggle={vi.fn()}
      />,
    )
    expect(screen.getByRole('button', { name: /like/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /love/i })).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /high impact/i }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /needs clarification/i }),
    ).toBeInTheDocument()
  })

  it('shows aggregated counts per type', () => {
    const reactions: Reaction[] = [
      reaction({ type: 'like', user_id: ME }),
      reaction({ type: 'like', user_id: SOMEONE_ELSE }),
      reaction({ type: 'love', user_id: SOMEONE_ELSE }),
    ]
    render(
      <ReactionBar
        reactions={reactions}
        currentUserId={ME}
        canReact
        onToggle={vi.fn()}
      />,
    )
    const likeBtn = screen.getByRole('button', { name: /like/i })
    expect(likeBtn).toHaveTextContent('2')
    const loveBtn = screen.getByRole('button', { name: /love/i })
    expect(loveBtn).toHaveTextContent('1')
    const impactBtn = screen.getByRole('button', { name: /high impact/i })
    expect(impactBtn).toHaveTextContent('0')
  })

  it('calls onToggle with the type that was clicked', async () => {
    const user = userEvent.setup()
    const onToggle = vi.fn()
    render(
      <ReactionBar
        reactions={[]}
        currentUserId={ME}
        canReact
        onToggle={onToggle}
      />,
    )
    await user.click(screen.getByRole('button', { name: /high impact/i }))
    expect(onToggle).toHaveBeenCalledExactlyOnceWith('impact')
  })

  it('disables every button when there is no current user', () => {
    render(
      <ReactionBar
        reactions={[]}
        currentUserId={null}
        canReact
        onToggle={vi.fn()}
      />,
    )
    for (const name of [
      /like/i,
      /love/i,
      /high impact/i,
      /needs clarification/i,
    ]) {
      expect(screen.getByRole('button', { name })).toBeDisabled()
    }
  })

  it('disables every button when canReact is false (board is locked)', () => {
    render(
      <ReactionBar
        reactions={[]}
        currentUserId={ME}
        canReact={false}
        onToggle={vi.fn()}
      />,
    )
    for (const name of [
      /like/i,
      /love/i,
      /high impact/i,
      /needs clarification/i,
    ]) {
      expect(screen.getByRole('button', { name })).toBeDisabled()
    }
  })
})
