import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { StickerDialog } from './StickerDialog'
import type { Sticker } from '../lib/stickers'
import type { Category } from '../lib/categories'

const NOW_ISO = new Date().toISOString()

const categories: Category[] = [
  { id: 'c-1', board_id: 'b-1', name: 'Ideas', color: '#EFE89B', position: 0 },
]

function makeSticker(overrides: Partial<Sticker> = {}): Sticker {
  return {
    id: 's-1',
    board_id: 'b-1',
    category_id: 'c-1',
    title: 'Add dark mode toggle',
    description: null,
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

describe('StickerDialog admin banner', () => {
  it('shows the admin moderation banner when asAdmin and editing', () => {
    render(
      <StickerDialog
        mode={{ kind: 'edit', sticker: makeSticker() }}
        categories={categories}
        asAdmin
        onCancel={vi.fn()}
        onSubmit={vi.fn()}
      />,
    )
    expect(
      screen.getByText(/Editing as admin — author will not change/),
    ).toBeInTheDocument()
  })

  it('hides the banner when asAdmin is false', () => {
    render(
      <StickerDialog
        mode={{ kind: 'edit', sticker: makeSticker() }}
        categories={categories}
        onCancel={vi.fn()}
        onSubmit={vi.fn()}
      />,
    )
    expect(
      screen.queryByText(/Editing as admin/),
    ).not.toBeInTheDocument()
  })

  it('hides the banner in create mode even when asAdmin is true', () => {
    render(
      <StickerDialog
        mode={{ kind: 'create', categoryId: 'c-1' }}
        categories={categories}
        asAdmin
        onCancel={vi.fn()}
        onSubmit={vi.fn()}
      />,
    )
    expect(
      screen.queryByText(/Editing as admin/),
    ).not.toBeInTheDocument()
  })
})
