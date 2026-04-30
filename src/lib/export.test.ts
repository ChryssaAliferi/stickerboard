import { describe, expect, it } from 'vitest'
import Papa from 'papaparse'
import { buildExportRows, rowsToCsv } from './export'
import type { Category } from './categories'
import type { Reaction } from './reactions'
import type { Sticker } from './stickers'

const BOARD_ID = 'board-1'

const categories: Category[] = [
  {
    id: 'c-ideas',
    board_id: BOARD_ID,
    name: 'Ideas',
    color: '#EFE89B',
    position: 0,
  },
  {
    id: 'c-risks',
    board_id: BOARD_ID,
    name: 'Risks',
    color: '#B8DCC4',
    position: 1,
  },
]

const stickers: Sticker[] = [
  {
    id: 's-1',
    board_id: BOARD_ID,
    category_id: 'c-ideas',
    title: 'Add "dark mode"',
    description: 'Multi-line\nwith comma, quote " and tab\there.',
    color: null,
    author_id: 'u-a',
    author_name: 'Müller',
    position: 0,
    created_at: '2026-04-29T10:00:00Z',
    updated_at: '2026-04-29T10:00:00Z',
    edited_by_admin: false,
  },
  {
    id: 's-2',
    board_id: BOARD_ID,
    category_id: 'c-risks',
    title: 'Émigré café',
    description: null,
    color: null,
    author_id: 'u-b',
    author_name: '危险 user',
    position: 0,
    created_at: '2026-04-29T11:00:00Z',
    updated_at: '2026-04-29T11:00:00Z',
    edited_by_admin: false,
  },
]

const reactions: Reaction[] = [
  {
    id: 'r-1',
    board_id: BOARD_ID,
    sticker_id: 's-1',
    user_id: 'u-x',
    type: 'like',
    created_at: 'x',
  },
  {
    id: 'r-2',
    board_id: BOARD_ID,
    sticker_id: 's-1',
    user_id: 'u-y',
    type: 'like',
    created_at: 'x',
  },
  {
    id: 'r-3',
    board_id: BOARD_ID,
    sticker_id: 's-1',
    user_id: 'u-z',
    type: 'love',
    created_at: 'x',
  },
  {
    id: 'r-4',
    board_id: BOARD_ID,
    sticker_id: 's-2',
    user_id: 'u-q',
    type: 'impact',
    created_at: 'x',
  },
  {
    id: 'r-5',
    board_id: BOARD_ID,
    sticker_id: 's-2',
    user_id: 'u-r',
    type: 'clarify',
    created_at: 'x',
  },
]

describe('buildExportRows', () => {
  it('returns one row per sticker', () => {
    expect(buildExportRows(stickers, categories, reactions)).toHaveLength(2)
  })

  it('joins category name onto each sticker', () => {
    const rows = buildExportRows(stickers, categories, reactions)
    expect(rows[0].category).toBe('Ideas')
    expect(rows[1].category).toBe('Risks')
  })

  it('aggregates reaction counts per type', () => {
    const [s1, s2] = buildExportRows(stickers, categories, reactions)
    expect(s1).toMatchObject({
      like_count: 2,
      love_count: 1,
      impact_count: 0,
      clarify_count: 0,
    })
    expect(s2).toMatchObject({
      like_count: 0,
      love_count: 0,
      impact_count: 1,
      clarify_count: 1,
    })
  })

  it('coerces null description to empty string', () => {
    const rows = buildExportRows(stickers, categories, reactions)
    expect(rows[1].description).toBe('')
  })

  it('falls back to empty category name if the category was deleted', () => {
    const orphaned: Sticker = { ...stickers[0], category_id: 'gone' }
    const [row] = buildExportRows([orphaned], categories, reactions)
    expect(row.category).toBe('')
  })

  it('returns zero counts when there are no reactions at all', () => {
    const [row] = buildExportRows([stickers[0]], categories, [])
    expect(row.like_count).toBe(0)
    expect(row.love_count).toBe(0)
  })
})

describe('rowsToCsv', () => {
  const rows = buildExportRows(stickers, categories, reactions)
  const csv = rowsToCsv(rows)

  it('starts with a UTF-8 BOM so Excel detects the encoding', () => {
    expect(csv.charCodeAt(0)).toBe(0xfeff)
  })

  it('uses CRLF line endings', () => {
    expect(csv).toContain('\r\n')
  })

  it('round-trips through papaparse with the expected column set', () => {
    const body = csv.slice(1) // strip BOM
    const parsed = Papa.parse<Record<string, string>>(body, { header: true })
    expect(parsed.errors).toEqual([])
    expect(parsed.data).toHaveLength(2)
    expect(parsed.meta.fields).toEqual([
      'sticker_id',
      'title',
      'description',
      'category',
      'author',
      'created_at',
      'updated_at',
      'like_count',
      'love_count',
      'impact_count',
      'clarify_count',
    ])
  })

  it('escapes embedded quotes, commas, and newlines', () => {
    const body = csv.slice(1)
    const parsed = Papa.parse<Record<string, string>>(body, { header: true })
    const row = parsed.data.find((r) => r.sticker_id === 's-1')!
    expect(row.title).toBe('Add "dark mode"')
    expect(row.description).toBe(
      'Multi-line\nwith comma, quote " and tab\there.',
    )
  })

  it('preserves Unicode (Latin extended, CJK)', () => {
    const body = csv.slice(1)
    const parsed = Papa.parse<Record<string, string>>(body, { header: true })
    const row = parsed.data.find((r) => r.sticker_id === 's-2')!
    expect(row.title).toBe('Émigré café')
    expect(row.author).toBe('危险 user')
  })
})
