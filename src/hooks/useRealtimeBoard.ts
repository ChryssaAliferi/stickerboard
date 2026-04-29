import { useEffect, useLayoutEffect, useRef } from 'react'
import { supabase } from '../lib/supabase'
import type { Board } from '../lib/boards'

export function useRealtimeBoard(
  boardId: string | null,
  onChange: (board: Board) => void,
) {
  const onChangeRef = useRef(onChange)
  useLayoutEffect(() => {
    onChangeRef.current = onChange
  })

  useEffect(() => {
    if (!boardId || !supabase) return

    const channel = supabase
      .channel(`board:${boardId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'boards',
          filter: `id=eq.${boardId}`,
        },
        (payload) => {
          onChangeRef.current(payload.new as Board)
        },
      )
      .subscribe()

    return () => {
      supabase!.removeChannel(channel)
    }
  }, [boardId])
}
