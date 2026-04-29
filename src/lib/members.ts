import { supabase } from './supabase'
import type { Membership } from './boards'

function client() {
  if (!supabase) throw new Error('Supabase client is not configured')
  return supabase
}

export async function listMembers(boardId: string): Promise<Membership[]> {
  const { data, error } = await client()
    .from('memberships')
    .select('*')
    .eq('board_id', boardId)
    .order('created_at', { ascending: true })
  if (error) throw error
  return (data ?? []) as Membership[]
}

export async function setMemberRole(
  boardId: string,
  userId: string,
  role: 'admin' | 'user',
): Promise<void> {
  const { error } = await client()
    .from('memberships')
    .update({ role })
    .eq('board_id', boardId)
    .eq('user_id', userId)
  if (error) throw error
}

export async function removeMember(
  boardId: string,
  userId: string,
): Promise<void> {
  const { error } = await client()
    .from('memberships')
    .delete()
    .eq('board_id', boardId)
    .eq('user_id', userId)
  if (error) throw error
}
