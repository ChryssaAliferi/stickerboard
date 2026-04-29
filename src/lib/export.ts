import Papa from 'papaparse'
import { listCategories } from './categories'
import { listReactions, REACTION_TYPES, type ReactionType } from './reactions'
import { listStickers } from './stickers'

export type ExportRow = {
  sticker_id: string
  title: string
  description: string
  category: string
  author: string
  created_at: string
  updated_at: string
  like_count: number
  love_count: number
  impact_count: number
  clarify_count: number
}

export type ExportSummary = {
  rows: ExportRow[]
  csv: string
  totals: { stickers: number; reactions: number }
}

export async function generateBoardCsv(
  boardId: string,
): Promise<ExportSummary> {
  const [stickers, categories, reactions] = await Promise.all([
    listStickers(boardId),
    listCategories(boardId),
    listReactions(boardId),
  ])

  const catById = new Map(categories.map((c) => [c.id, c]))

  const countsByStickerId = new Map<string, Record<ReactionType, number>>()
  for (const r of reactions) {
    let counts = countsByStickerId.get(r.sticker_id)
    if (!counts) {
      counts = { like: 0, love: 0, impact: 0, clarify: 0 }
      countsByStickerId.set(r.sticker_id, counts)
    }
    counts[r.type] += 1
  }

  const rows: ExportRow[] = stickers.map((s) => {
    const counts = countsByStickerId.get(s.id)
    return {
      sticker_id: s.id,
      title: s.title,
      description: s.description ?? '',
      category: catById.get(s.category_id)?.name ?? '',
      author: s.author_name,
      created_at: s.created_at,
      updated_at: s.updated_at,
      like_count: counts?.like ?? 0,
      love_count: counts?.love ?? 0,
      impact_count: counts?.impact ?? 0,
      clarify_count: counts?.clarify ?? 0,
    }
  })

  const csvBody = Papa.unparse(rows, { header: true, newline: '\r\n' })
  // BOM helps Excel detect UTF-8 reliably.
  const csv = '﻿' + csvBody

  return {
    rows,
    csv,
    totals: { stickers: stickers.length, reactions: reactions.length },
  }
}

// Just so it's obvious in the code that the four types are accounted for.
void REACTION_TYPES
