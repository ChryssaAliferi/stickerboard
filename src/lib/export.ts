import Papa from 'papaparse'
import { listCategories, type Category } from './categories'
import {
  listReactions,
  REACTION_TYPES,
  type Reaction,
  type ReactionType,
} from './reactions'
import { listStickers, type Sticker } from './stickers'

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

/**
 * Pure: turn fetched rows into the flat shape used by the CSV.
 * Exported so it can be unit-tested without Supabase.
 */
export function buildExportRows(
  stickers: Sticker[],
  categories: Category[],
  reactions: Reaction[],
): ExportRow[] {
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

  return stickers.map((s) => {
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
}

/**
 * Pure: serialize rows to a UTF-8 CSV string with BOM (so Excel
 * detects encoding) and CRLF line endings.
 */
export function rowsToCsv(rows: ExportRow[]): string {
  const body = Papa.unparse(rows, { header: true, newline: '\r\n' })
  return '﻿' + body
}

export async function generateBoardCsv(
  boardId: string,
): Promise<ExportSummary> {
  const [stickers, categories, reactions] = await Promise.all([
    listStickers(boardId),
    listCategories(boardId),
    listReactions(boardId),
  ])

  const rows = buildExportRows(stickers, categories, reactions)

  return {
    rows,
    csv: rowsToCsv(rows),
    totals: { stickers: stickers.length, reactions: reactions.length },
  }
}

// Just so it's obvious in the code that the four types are accounted for.
void REACTION_TYPES
