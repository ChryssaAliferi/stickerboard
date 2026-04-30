import { supabase } from './supabase'

export type Sticker = {
  id: string
  board_id: string
  category_id: string
  title: string
  description: string | null
  color: string | null
  author_id: string | null
  author_name: string
  position: number
  created_at: string
  updated_at: string
  edited_by_admin: boolean
}

export type CreateStickerInput = {
  boardId: string
  categoryId: string
  title: string
  description?: string
  color?: string
  authorId: string
  authorName: string
}

export type UpdateStickerInput = {
  title?: string
  description?: string | null
  categoryId?: string
  color?: string | null
  /**
   * Set true when an admin is editing a sticker they did not author;
   * set false when the original author re-edits (clears the flag).
   * Omit for non-content updates (drag/move) so the flag is unaffected.
   */
  editedByAdmin?: boolean
}

function client() {
  if (!supabase) throw new Error('Supabase client is not configured')
  return supabase
}

export async function listStickers(boardId: string): Promise<Sticker[]> {
  const { data, error } = await client()
    .from('stickers')
    .select('*')
    .eq('board_id', boardId)
    .order('position', { ascending: true })
  if (error) throw error
  return (data ?? []) as Sticker[]
}

export async function createSticker(
  input: CreateStickerInput,
): Promise<Sticker> {
  const { data, error } = await client()
    .from('stickers')
    .insert({
      board_id: input.boardId,
      category_id: input.categoryId,
      title: input.title,
      description: input.description ?? null,
      color: input.color ?? null,
      author_id: input.authorId,
      author_name: input.authorName,
    })
    .select()
    .single()
  if (error) throw error
  return data as Sticker
}

export async function updateSticker(
  id: string,
  patch: UpdateStickerInput,
): Promise<Sticker> {
  const row: Record<string, unknown> = {}
  if (patch.title !== undefined) row.title = patch.title
  if (patch.description !== undefined) row.description = patch.description
  if (patch.categoryId !== undefined) row.category_id = patch.categoryId
  if (patch.color !== undefined) row.color = patch.color
  if (patch.editedByAdmin !== undefined) row.edited_by_admin = patch.editedByAdmin
  const { data, error } = await client()
    .from('stickers')
    .update(row)
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data as Sticker
}

export async function deleteSticker(id: string): Promise<void> {
  const { error } = await client().from('stickers').delete().eq('id', id)
  if (error) throw error
}

/**
 * Persist a drag-and-drop move. Pass the new ordering of each affected
 * column as an array of sticker IDs; this function renumbers `position`
 * to the array index and updates `category_id` on the moved sticker.
 *
 * `sourceColumnIds` should be null when the move stays within one column.
 */
export async function persistStickerMove(input: {
  stickerId: string
  toCategoryId: string
  sourceColumnIds: string[] | null
  destColumnIds: string[]
}): Promise<void> {
  const sb = client()
  const updates: PromiseLike<unknown>[] = []

  if (input.sourceColumnIds) {
    input.sourceColumnIds.forEach((id, i) => {
      updates.push(sb.from('stickers').update({ position: i }).eq('id', id))
    })
  }

  input.destColumnIds.forEach((id, i) => {
    const patch: Record<string, unknown> = { position: i }
    if (id === input.stickerId) patch.category_id = input.toCategoryId
    updates.push(sb.from('stickers').update(patch).eq('id', id))
  })

  await Promise.all(updates)
}
