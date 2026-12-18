import { supabase } from './supabase'
import { slugify } from './slug'

export type Board = {
  id: string
  slug: string
  name: string
  is_locked: boolean
  is_blind: boolean
  created_by: string | null
  created_at: string
}

export type Membership = {
  board_id: string
  user_id: string
  role: 'admin' | 'user'
  display_name: string | null
  created_at: string
  last_seen_at: string
}

const DEFAULT_CATEGORIES: { name: string; color: string }[] = [
  { name: 'Product Ideas', color: '#EFE89B' },
  { name: 'Improvements', color: '#B5EFE9' },
  { name: 'Customer Pain Points', color: '#F8B5B5' },
  { name: 'Technical Debt', color: '#FBC2B0' },
  { name: 'Questions', color: '#B7DBF5' },
  { name: 'Risks', color: '#B8DCC4' },
]

function client() {
  if (!supabase) throw new Error('Supabase client is not configured')
  return supabase
}

export async function getBoardBySlug(slug: string): Promise<Board | null> {
  const { data, error } = await client()
    .from('boards')
    .select('*')
    .eq('slug', slug)
    .maybeSingle()
  if (error) throw error
  return data as Board | null
}

export async function getMembership(
  boardId: string,
  userId: string,
): Promise<Membership | null> {
  const { data, error } = await client()
    .from('memberships')
    .select('*')
    .eq('board_id', boardId)
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw error
  return data as Membership | null
}

export async function updateOwnDisplayName(
  boardId: string,
  userId: string,
  displayName: string,
): Promise<void> {
  const { error } = await client()
    .from('memberships')
    .update({ display_name: displayName })
    .eq('board_id', boardId)
    .eq('user_id', userId)
  if (error) throw error
}

export async function setBoardLocked(
  boardId: string,
  isLocked: boolean,
): Promise<void> {
  const { error } = await client()
    .from('boards')
    .update({ is_locked: isLocked })
    .eq('id', boardId)
  if (error) throw error
}

export async function setBoardBlind(
  boardId: string,
  isBlind: boolean,
): Promise<void> {
  const { error } = await client()
    .from('boards')
    .update({ is_blind: isBlind })
    .eq('id', boardId)
  if (error) throw error
}

export async function joinBoardAsUser(
  boardId: string,
  userId: string,
  displayName: string | null,
): Promise<void> {
  const { error } = await client().from('memberships').insert({
    board_id: boardId,
    user_id: userId,
    role: 'user',
    display_name: displayName,
  })
  if (error && error.code !== '23505') throw error
}

export async function createBoard(
  name: string,
  userId: string,
  displayName: string,
): Promise<Board> {
  const slug = slugify(name)
  const sb = client()

  const { data: board, error: boardErr } = await sb
    .from('boards')
    .insert({ name, slug, created_by: userId })
    .select()
    .single()
  if (boardErr) throw boardErr

  // Admin membership for the creator is created automatically by the
  // boards_set_admin_membership trigger (see 0003_creator_admin_trigger.sql).
  // Stamp it with the creator's display name.
  await sb
    .from('memberships')
    .update({ display_name: displayName })
    .eq('board_id', board.id)
    .eq('user_id', userId)

  const { error: catErr } = await sb.from('categories').insert(
    DEFAULT_CATEGORIES.map((c, i) => ({
      board_id: board.id,
      name: c.name,
      color: c.color,
      position: i,
    })),
  )
  if (catErr) throw catErr

  return board as Board
}

export type MyBoard = {
  board_id: string
  slug: string
  name: string
  is_locked: boolean
  role: 'admin' | 'user'
  joined_at: string
  last_seen_at: string
}

type MyBoardRow = {
  board_id: string
  role: 'admin' | 'user'
  created_at: string
  last_seen_at: string
  boards: { slug: string; name: string; is_locked: boolean } | null
}

// Boards this browser has opened: one row per membership, most recently
// visited first. Membership rows are only created when someone opens (or
// creates) a board, so this is exactly "boards I've entered".
export async function listMyBoards(userId: string): Promise<MyBoard[]> {
  const { data, error } = await client()
    .from('memberships')
    .select(
      'board_id, role, created_at, last_seen_at, boards!inner(slug, name, is_locked)',
    )
    .eq('user_id', userId)
    .order('last_seen_at', { ascending: false })
  if (error) throw error
  return ((data ?? []) as unknown as MyBoardRow[])
    .filter((r) => r.boards !== null)
    .map((r) => ({
      board_id: r.board_id,
      slug: r.boards!.slug,
      name: r.boards!.name,
      is_locked: r.boards!.is_locked,
      role: r.role,
      joined_at: r.created_at,
      last_seen_at: r.last_seen_at,
    }))
}

// Stamp the current user's last visit with the server clock.
export async function touchBoardVisit(boardId: string): Promise<void> {
  const { error } = await client().rpc('touch_board_visit', {
    target_board: boardId,
  })
  if (error) throw error
}

// Remove a board from "Your boards" by deleting the user's own membership.
// Opening the board again re-joins it. The DB refuses this for the last
// admin of a board (see 0013_your_boards.sql).
export async function leaveBoard(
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

export function boardUrl(slug: string, origin = window.location.origin) {
  return `${origin}/b/${slug}`
}
