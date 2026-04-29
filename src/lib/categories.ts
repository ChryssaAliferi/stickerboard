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
