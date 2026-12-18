import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { boardUrl, leaveBoard, listMyBoards, type MyBoard } from '../lib/boards'
import { relativeTime } from '../lib/time'
import { useToast } from '../hooks/useToast'

type Props = { userId: string }

type Load =
  | { status: 'loading' }
  | { status: 'ready'; boards: MyBoard[] }
  | { status: 'error'; message: string }

// Container: loads the current user's boards and wires copy / leave.
export function YourBoards({ userId }: Props) {
  const { showToast } = useToast()
  const [load, setLoad] = useState<Load>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    async function run() {
      try {
        const boards = await listMyBoards(userId)
        if (!cancelled) setLoad({ status: 'ready', boards })
      } catch (err) {
        if (!cancelled) setLoad({ status: 'error', message: errorMessage(err) })
      }
    }
    run()
    return () => {
      cancelled = true
    }
  }, [userId])

  async function handleCopy(board: MyBoard) {
    try {
      await navigator.clipboard.writeText(boardUrl(board.slug))
      showToast(`Link to "${board.name}" copied`, 'info')
    } catch {
      showToast("Couldn't copy the link", 'error')
    }
  }

  async function handleLeave(board: MyBoard) {
    try {
      await leaveBoard(board.board_id, userId)
      setLoad((prev) =>
        prev.status === 'ready'
          ? {
              ...prev,
              boards: prev.boards.filter((b) => b.board_id !== board.board_id),
            }
          : prev,
      )
      showToast(`Removed "${board.name}" from your boards`, 'info')
    } catch (err) {
      showToast(errorMessage(err), 'error')
    }
  }

  if (load.status === 'loading') {
    return (
      <Section>
        <p className="text-text-muted text-sm">Loading your boards…</p>
      </Section>
    )
  }
  if (load.status === 'error') {
    return (
      <Section>
        <p className="text-danger text-sm">{load.message}</p>
      </Section>
    )
  }
  return (
    <YourBoardsList
      boards={load.boards}
      onCopy={handleCopy}
      onLeave={handleLeave}
    />
  )
}

type ListProps = {
  boards: MyBoard[]
  onCopy: (board: MyBoard) => void
  onLeave: (board: MyBoard) => void
  now?: Date
}

// Presentational list, kept separate so it can be tested without Supabase.
export function YourBoardsList({ boards, onCopy, onLeave, now }: ListProps) {
  return (
    <Section>
      {boards.length === 0 ? (
        <p className="text-text-muted text-sm">
          Boards you open or create will show up here. The list is saved in this
          browser.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {boards.map((b) => (
            <BoardRow
              key={b.board_id}
              board={b}
              onCopy={onCopy}
              onLeave={onLeave}
              now={now}
            />
          ))}
        </ul>
      )}
    </Section>
  )
}

function BoardRow({
  board,
  onCopy,
  onLeave,
  now,
}: {
  board: MyBoard
  onCopy: (board: MyBoard) => void
  onLeave: (board: MyBoard) => void
  now?: Date
}) {
  const [confirming, setConfirming] = useState(false)

  return (
    <li className="border-border-soft bg-surface-card flex items-center gap-3 rounded-md border px-4 py-3">
      <div className="min-w-0 flex-1">
        <Link
          to={`/b/${board.slug}`}
          className="text-text-primary block truncate text-sm font-semibold hover:underline"
        >
          {board.name}
        </Link>
        <div className="text-text-muted mt-1 flex flex-wrap items-center gap-2 text-xs">
          <span
            className={
              board.role === 'admin'
                ? 'rounded-pill bg-accent/15 text-accent px-2 py-0.5 font-medium'
                : 'rounded-pill bg-surface-muted text-text-secondary px-2 py-0.5 font-medium'
            }
          >
            {board.role === 'admin' ? 'Admin' : 'Member'}
          </span>
          {board.is_locked && (
            <span className="flex items-center gap-1" aria-label="Locked">
              <LockIcon />
              Locked
            </span>
          )}
          <span>Last visit {relativeTime(board.last_seen_at, now)}</span>
        </div>
      </div>

      {confirming ? (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setConfirming(false)
              onLeave(board)
            }}
            className="text-danger text-xs font-semibold"
          >
            Remove
          </button>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            className="text-text-secondary text-xs"
          >
            Cancel
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-1">
          <IconButton
            label={`Copy link to ${board.name}`}
            onClick={() => onCopy(board)}
          >
            <LinkIcon />
          </IconButton>
          <IconButton
            label={`Remove ${board.name} from my boards`}
            onClick={() => setConfirming(true)}
          >
            <XIcon />
          </IconButton>
        </div>
      )}
    </li>
  )
}

function Section({ children }: { children: React.ReactNode }) {
  return (
    <section aria-labelledby="your-boards-heading" className="mb-10">
      <h2
        id="your-boards-heading"
        className="text-text-primary mb-3 text-lg font-semibold"
      >
        Your boards
      </h2>
      {children}
    </section>
  )
}

function IconButton({
  label,
  onClick,
  children,
}: {
  label: string
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="text-text-secondary hover:bg-surface-muted hover:text-text-primary flex h-8 w-8 items-center justify-center rounded-sm"
    >
      {children}
    </button>
  )
}

function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message
  if (err && typeof err === 'object' && 'message' in err) {
    return String((err as { message: unknown }).message)
  }
  return 'Something went wrong'
}

const iconProps = {
  width: 16,
  height: 16,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
}

function LinkIcon() {
  return (
    <svg {...iconProps}>
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  )
}

function XIcon() {
  return (
    <svg {...iconProps}>
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  )
}

function LockIcon() {
  return (
    <svg {...iconProps} width={12} height={12}>
      <rect x="3" y="11" width="18" height="11" rx="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  )
}
