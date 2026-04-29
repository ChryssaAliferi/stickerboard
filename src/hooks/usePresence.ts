import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export type Presence = {
  user_id: string
  display_name: string
  joined_at: string
}

type Tracked = Presence & { presence_ref: string }

export function usePresence(
  boardId: string | null,
  userId: string | null,
  displayName: string | null,
): Presence[] {
  const [present, setPresent] = useState<Presence[]>([])

  useEffect(() => {
    if (!boardId || !userId || !displayName || !supabase) return

    const channel = supabase.channel(`presence:${boardId}`, {
      config: { presence: { key: userId } },
    })

    channel.on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState<Tracked>()
      const flat: Presence[] = Object.values(state)
        .flat()
        .map((m) => ({
          user_id: m.user_id,
          display_name: m.display_name,
          joined_at: m.joined_at,
        }))
      // dedupe by user_id (multiple tabs/devices same uid)
      const byId = new Map<string, Presence>()
      for (const p of flat) {
        if (!byId.has(p.user_id)) byId.set(p.user_id, p)
      }
      setPresent(Array.from(byId.values()))
    })

    channel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        await channel.track({
          user_id: userId,
          display_name: displayName,
          joined_at: new Date().toISOString(),
        })
      }
    })

    return () => {
      supabase!.removeChannel(channel)
    }
  }, [boardId, userId, displayName])

  return present
}
