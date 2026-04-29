import { useEffect, useLayoutEffect, useRef } from 'react'
import { supabase } from '../lib/supabase'
import type { Sticker } from '../lib/stickers'

type Handlers = {
  onInsert: (sticker: Sticker) => void
  onUpdate: (sticker: Sticker) => void
  onDelete: (id: string) => void
}

export function useRealtimeStickers(
  boardId: string | null,
  handlers: Handlers,
) {
  const handlersRef = useRef(handlers)
  useLayoutEffect(() => {
    handlersRef.current = handlers
  })

  useEffect(() => {
    if (!boardId || !supabase) return

    const channel = supabase
      .channel(`stickers:${boardId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'stickers',
          filter: `board_id=eq.${boardId}`,
        },
        (payload) => {
          const h = handlersRef.current
          if (payload.eventType === 'INSERT') {
            h.onInsert(payload.new as Sticker)
          } else if (payload.eventType === 'UPDATE') {
            h.onUpdate(payload.new as Sticker)
          } else if (payload.eventType === 'DELETE') {
            const old = payload.old as { id?: string }
            if (old.id) h.onDelete(old.id)
          }
        },
      )
      .subscribe()

    return () => {
      supabase!.removeChannel(channel)
    }
  }, [boardId])
}
