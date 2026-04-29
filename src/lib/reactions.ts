import { supabase } from './supabase'

export const REACTION_TYPES = ['like', 'love', 'impact', 'clarify'] as const
export type ReactionType = (typeof REACTION_TYPES)[number]

export type Reaction = {
  id: string
  board_id: string
  sticker_id: string
  user_id: string
  type: ReactionType
  created_at: string
}

function client() {
  if (!supabase) throw new Error('Supabase client is not configured')
  return supabase
}

export async function listReactions(boardId: string): Promise<Reaction[]> {
  const { data, error } = await client()
    .from('reactions')
    .select('*')
    .eq('board_id', boardId)
  if (error) throw error
  return (data ?? []) as Reaction[]
}

/** Toggle a reaction. If the user already has this type on this sticker, remove it; else add it. */
export async function toggleReaction(input: {
  stickerId: string
  userId: string
  type: ReactionType
}): Promise<'added' | 'removed'> {
  const sb = client()
  const { data: existing, error: lookupErr } = await sb
    .from('reactions')
    .select('id')
    .eq('sticker_id', input.stickerId)
    .eq('user_id', input.userId)
    .eq('type', input.type)
    .maybeSingle()
  if (lookupErr) throw lookupErr

  if (existing) {
    const { error } = await sb.from('reactions').delete().eq('id', existing.id)
    if (error) throw error
    return 'removed'
  }

  const { error } = await sb.from('reactions').insert({
    sticker_id: input.stickerId,
    user_id: input.userId,
    type: input.type,
  })
  if (error) throw error
  return 'added'
}
