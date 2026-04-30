import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StickerCard } from './StickerCard'
import type { Sticker } from '../lib/stickers'

const NOW_ISO = new Date(Date.now() - 5 * 60_000).toISOString() // 5 min ago

function makeSticker(overrides: Partial<Sticker> = {}): Sticker {
  return {
    id: 's-1',
    board_id: 'b-1',
    category_id: 'c-1',
    title: 'Add dark mode toggle',
    description: 'Late-night sessions need it.',
    color: null,
    author_id: 'u-1',
    author_name: 'Maya',
    position: 0,
    created_at: NOW_ISO,
    updated_at: NOW_ISO,
    edited_by_admin: false,
    ...overrides,
  }
}

const baseProps = {
  reactions: [],
  fallbackColor: '#EFE89B',
  currentUserId: 'u-1',
  canReact: true,
  onToggleReaction: vi.fn(),
}

describe('StickerCard', () => {
  it('renders the sticker title, description, author, and a relative time', () => {
    render(
      <StickerCard
        {...baseProps}
        sticker={makeSticker()}
        canModerate={false}
      />,
    )
    expect(screen.getByText('Add dark mode toggle')).toBeInTheDocument()
    expect(screen.getByText('Late-night sessions need it.')).toBeInTheDocument()
    expect(screen.getByText('Maya')).toBeInTheDocument()
    expect(screen.getByText(/ago$/)).toBeInTheDocument()
  })

  it('omits the description block when there is no description', () => {
    render(
      <StickerCard
        {...baseProps}
        sticker={makeSticker({ description: null })}
        canModerate={false}
      />,
    )
    expect(
      screen.queryByText('Late-night sessions need it.'),
    ).not.toBeInTheDocument()
  })

  it('hides Edit and Delete affordances when the user cannot moderate', () => {
    render(
      <StickerCard
        {...baseProps}
        sticker={makeSticker()}
        canModerate={false}
      />,
    )
    expect(
      screen.queryByRole('button', { name: /edit sticker/i }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /delete sticker/i }),
    ).not.toBeInTheDocument()
  })

  it('shows Edit and Delete buttons when canModerate is true', () => {
    render(
      <StickerCard
        {...baseProps}
        sticker={makeSticker()}
        canModerate
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    )
    expect(
      screen.getByRole('button', { name: /edit sticker/i }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /delete sticker/i }),
    ).toBeInTheDocument()
  })

  it('fires onEdit and onDelete when their buttons are clicked', async () => {
    const user = userEvent.setup()
    const onEdit = vi.fn()
    const onDelete = vi.fn()
    render(
      <StickerCard
        {...baseProps}
        sticker={makeSticker()}
        canModerate
        onEdit={onEdit}
        onDelete={onDelete}
      />,
    )
    await user.click(screen.getByRole('button', { name: /edit sticker/i }))
    await user.click(screen.getByRole('button', { name: /delete sticker/i }))
    expect(onEdit).toHaveBeenCalledOnce()
    expect(onDelete).toHaveBeenCalledOnce()
  })

  it('uses the sticker color when provided, falling back otherwise', () => {
    const { container, rerender } = render(
      <StickerCard
        {...baseProps}
        sticker={makeSticker({ color: '#FF00FF' })}
        canModerate={false}
      />,
    )
    expect(container.firstChild).toHaveStyle({ backgroundColor: '#FF00FF' })

    rerender(
      <StickerCard
        {...baseProps}
        sticker={makeSticker({ color: null })}
        canModerate={false}
      />,
    )
    expect(container.firstChild).toHaveStyle({ backgroundColor: '#EFE89B' })
  })

  it('shows the "edited by admin" footer when the flag is set', () => {
    render(
      <StickerCard
        {...baseProps}
        sticker={makeSticker({ edited_by_admin: true })}
        canModerate={false}
      />,
    )
    expect(screen.getByText('edited by admin')).toBeInTheDocument()
  })

  it('omits the "edited by admin" footer when the flag is false', () => {
    render(
      <StickerCard
        {...baseProps}
        sticker={makeSticker({ edited_by_admin: false })}
        canModerate={false}
      />,
    )
    expect(screen.queryByText('edited by admin')).not.toBeInTheDocument()
  })

  it('does not leak title, description, or author into the DOM when blurred', () => {
    render(
      <StickerCard
        {...baseProps}
        sticker={makeSticker({ edited_by_admin: true })}
        canModerate
        isBlurred
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    )
    expect(screen.queryByText('Add dark mode toggle')).not.toBeInTheDocument()
    expect(
      screen.queryByText('Late-night sessions need it.'),
    ).not.toBeInTheDocument()
    expect(screen.queryByText('Maya')).not.toBeInTheDocument()
    expect(screen.queryByText('edited by admin')).not.toBeInTheDocument()
  })

  it('does not render moderation buttons or reaction buttons when blurred', () => {
    render(
      <StickerCard
        {...baseProps}
        sticker={makeSticker()}
        canModerate
        isBlurred
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    )
    expect(
      screen.queryByRole('button', { name: /edit sticker/i }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /delete sticker/i }),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /like/i })).not.toBeInTheDocument()
  })

  it('exposes a screen-reader-only "hidden sticker" announcement when blurred', () => {
    render(
      <StickerCard
        {...baseProps}
        sticker={makeSticker()}
        canModerate={false}
        isBlurred
      />,
    )
    expect(
      screen.getByText(/Hidden sticker — content is hidden until the host reveals it\./),
    ).toBeInTheDocument()
  })

  it('renders the reaction bar with the four type buttons', () => {
    render(
      <StickerCard
        {...baseProps}
        sticker={makeSticker()}
        canModerate={false}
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
})
