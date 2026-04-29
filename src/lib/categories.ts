import { supabase } from './supabase'

export type Category = {
  id: string
  board_id: string
  name: string
  color: string
  position: number
}

function client() {
  if (!supabase) throw new Error('Supabase client is not configured')
  return supabase
}

export async function listCategories(boardId: string): Promise<Category[]> {
  const { data, error } = await client()
    .from('categories')
    .select('*')
    .eq('board_id', boardId)
    .order('position', { ascending: true })
  if (error) throw error
  return (data ?? []) as Category[]
}

export async function createCategory(input: {
  boardId: string
  name: string
  color: string
}): Promise<Category> {
  const sb = client()
  const { count } = await sb
    .from('categories')
    .select('*', { count: 'exact', head: true })
    .eq('board_id', input.boardId)
  const { data, error } = await sb
    .from('categories')
    .insert({
      board_id: input.boardId,
      name: input.name,
      color: input.color,
      position: count ?? 0,
    })
    .select()
    .single()
  if (error) throw error
  return data as Category
}

export async function updateCategory(
  id: string,
  patch: { name?: string; color?: string },
): Promise<void> {
  const { error } = await client().from('categories').update(patch).eq('id', id)
  if (error) throw error
}

export async function deleteCategory(id: string): Promise<void> {
  const sb = client()
  const { count, error: countErr } = await sb
    .from('stickers')
    .select('*', { count: 'exact', head: true })
    .eq('category_id', id)
  if (countErr) throw countErr
  if ((count ?? 0) > 0) {
    throw new Error(
      `Cannot delete: category contains ${count} sticker${count === 1 ? '' : 's'}. Move or remove them first.`,
    )
  }
  const { error } = await sb.from('categories').delete().eq('id', id)
  if (error) throw error
}

export async function reorderCategories(orderedIds: string[]): Promise<void> {
  const sb = client()
  const updates: PromiseLike<unknown>[] = orderedIds.map((id, i) =>
    sb.from('categories').update({ position: i }).eq('id', id),
  )
  await Promise.all(updates)
}
