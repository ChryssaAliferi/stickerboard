import { useEffect, useState } from 'react'
import { getBoardBySlug, setBoardLocked, type Board } from '../lib/boards'
import { useRealtimeBoard } from '../hooks/useRealtimeBoard'

export function AdminSettingsPanel({ initialBoard }: { initialBoard: Board }) {
  const [board, setBoard] = useState<Board>(initialBoard)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    getBoardBySlug(initialBoard.slug)
      .then((fresh) => {
        if (!cancelled && fresh) setBoard(fresh)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [initialBoard.slug])

  useRealtimeBoard(board.id, (b) => setBoard(b))

  async function toggleLock() {
    setBusy(true)
    setError(null)
    try {
      await setBoardLocked(board.id, !board.is_locked)
      setBoard({ ...board, is_locked: !board.is_locked })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <h2 className="text-text-primary mb-1 text-2xl font-bold">
        Board settings
      </h2>
      <p className="text-text-secondary mb-6 text-sm">
        Control how visitors interact with the board.
      </p>

      {error && (
        <p className="bg-danger/10 text-danger mb-4 rounded-md px-3 py-2 text-sm">
          {error}
        </p>
      )}

      <div className="bg-surface-muted flex items-center justify-between gap-4 rounded-md px-4 py-4">
        <div className="min-w-0">
          <p className="text-text-primary text-sm font-semibold">Lock board</p>
          <p className="text-text-secondary mt-1 text-xs">
            Freeze the board after a session ends. Visitors keep read access;
            only admins can keep editing. Toggling this is broadcast to every
            connected client instantly.
          </p>
        </div>
        <button
          type="button"
          onClick={toggleLock}
          disabled={busy}
          aria-pressed={board.is_locked}
          className={`relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-50 ${
            board.is_locked ? 'bg-surface-inverse' : 'bg-border-soft'
          }`}
        >
          <span
            className={`bg-surface-card absolute top-1 h-5 w-5 rounded-full transition-all ${
              board.is_locked ? 'left-6' : 'left-1'
            }`}
          />
        </button>
      </div>
    </div>
  )
}
