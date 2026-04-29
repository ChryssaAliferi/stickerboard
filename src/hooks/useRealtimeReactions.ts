import { useEffect, useLayoutEffect, useRef } from 'react'
import { supabase } from '../lib/supabase'
import type { Reaction } from '../lib/reactions'

type Handlers = {
  onInsert: (reaction: Reaction) => void
  onDelete: (id: string) => void
}

export function useRealtimeReactions(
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
      .channel(`reactions:${boardId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'reactions',
          filter: `board_id=eq.${boardId}`,
        },
        (payload) => {
          const h = handlersRef.current
          if (payload.eventType === 'INSERT') {
            h.onInsert(payload.new as Reaction)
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
