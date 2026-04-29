import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import {
  getBoardBySlug,
  getMembership,
  joinBoardAsUser,
  type Board as BoardRow,
  type Membership,
} from '../lib/boards'
import { DisplayNameDialog } from '../components/DisplayNameDialog'
import { getStoredDisplayName, setStoredDisplayName } from '../lib/storage'

type LoadState =
  | { status: 'loading' }
  | { status: 'not-found' }
  | { status: 'error'; message: string }
  | { status: 'ready'; board: BoardRow; membership: Membership }

export function Board() {
  const { slug } = useParams<{ slug: string }>()
  const auth = useAuth()
  const [load, setLoad] = useState<LoadState>({ status: 'loading' })
  const [displayName, setDisplayName] = useState<string | null>(
    getStoredDisplayName(),
  )

  useEffect(() => {
    if (auth.status !== 'ready' || !auth.session || !slug) return
    let cancelled = false

    async function run() {
      if (auth.status !== 'ready' || !auth.session) return
      try {
        const board = await getBoardBySlug(slug!)
        if (cancelled) return
        if (!board) {
          setLoad({ status: 'not-found' })
          return
        }
        let membership = await getMembership(board.id, auth.session.user.id)
        if (!membership) {
          await joinBoardAsUser(board.id, auth.session.user.id)
          membership = await getMembership(board.id, auth.session.user.id)
        }
        if (cancelled) return
        if (!membership) {
          setLoad({ status: 'error', message: 'Could not register membership' })
          return
        }
        setLoad({ status: 'ready', board, membership })
      } catch (err) {
        if (cancelled) return
        setLoad({
          status: 'error',
          message: err instanceof Error ? err.message : 'Failed to load board',
        })
      }
    }

    run()
    return () => {
      cancelled = true
    }
  }, [auth, slug])

  function handleNameSubmit(name: string) {
    setStoredDisplayName(name)
    setDisplayName(name)
  }

  if (auth.status === 'unconfigured') {
    return <Centered>Supabase is not configured.</Centered>
  }
  if (auth.status === 'error') return <Centered>{auth.message}</Centered>
  if (auth.status === 'loading' || load.status === 'loading') {
    return <Centered>Loading board…</Centered>
  }
  if (load.status === 'not-found') {
    return (
      <Centered>
        <p className="mb-4">
          No board found at <code>/b/{slug}</code>.
        </p>
        <Link to="/" className="text-accent underline">
          Create a new board
        </Link>
      </Centered>
    )
  }
  if (load.status === 'error') {
    return <Centered>{load.message}</Centered>
  }

  const { board, membership } = load

  return (
    <>
      <div className="border-border-soft bg-surface-card border-b px-6 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <div>
            <h1 className="text-text-primary text-lg font-semibold">
              {board.name}
            </h1>
            <p className="text-text-muted text-xs">
              /b/{board.slug} · you are <strong>{membership.role}</strong>
              {displayName ? ` · ${displayName}` : ''}
            </p>
          </div>
          {membership.role === 'admin' && (
            <Link
              to={`/b/${board.slug}/admin`}
              className="rounded-pill border-border-soft bg-surface-card text-text-primary border px-4 py-2 text-sm font-medium"
            >
              Admin panel
            </Link>
          )}
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-6 py-16 text-center">
        <p className="text-text-secondary">
          The board is empty for now. Stickers and categories arrive in M2.
        </p>
      </div>
      {!displayName && (
        <DisplayNameDialog boardName={board.name} onSubmit={handleNameSubmit} />
      )}
    </>
  )
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-text-secondary mx-auto max-w-md px-6 py-20 text-center">
      {children}
    </div>
  )
}
