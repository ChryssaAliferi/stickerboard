import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import {
  getBoardBySlug,
  getMembership,
  type Board as BoardRow,
  type Membership,
} from '../lib/boards'

type LoadState =
  | { status: 'loading' }
  | { status: 'forbidden' }
  | { status: 'not-found' }
  | { status: 'error'; message: string }
  | { status: 'ready'; board: BoardRow; membership: Membership }

export function Admin() {
  const { slug } = useParams<{ slug: string }>()
  const auth = useAuth()
  const [load, setLoad] = useState<LoadState>({ status: 'loading' })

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
        const membership = await getMembership(board.id, auth.session.user.id)
        if (cancelled) return
        if (!membership || membership.role !== 'admin') {
          setLoad({ status: 'forbidden' })
          return
        }
        setLoad({ status: 'ready', board, membership })
      } catch (err) {
        if (cancelled) return
        setLoad({
          status: 'error',
          message: err instanceof Error ? err.message : 'Failed to load',
        })
      }
    }

    run()
    return () => {
      cancelled = true
    }
  }, [auth, slug])

  if (auth.status === 'loading' || load.status === 'loading') {
    return <Centered>Loading…</Centered>
  }
  if (auth.status === 'unconfigured') {
    return <Centered>Supabase is not configured.</Centered>
  }
  if (auth.status === 'error') return <Centered>{auth.message}</Centered>
  if (load.status === 'forbidden') {
    return (
      <Centered>
        <p className="mb-4">Admins only.</p>
        <Link to={`/b/${slug}`} className="text-accent underline">
          Back to board
        </Link>
      </Centered>
    )
  }
  if (load.status === 'not-found') {
    return <Centered>Board not found.</Centered>
  }
  if (load.status === 'error') return <Centered>{load.message}</Centered>

  const { board } = load

  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <Link to={`/b/${board.slug}`} className="text-text-secondary text-sm">
        ← Back to board
      </Link>
      <h1 className="text-text-primary mt-2 mb-1 text-2xl font-bold">
        {board.name} · Admin
      </h1>
      <p className="text-text-secondary">
        Category management, board lock, and CSV export arrive in M6 + M7.
      </p>
    </div>
  )
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-text-secondary mx-auto max-w-md px-6 py-20 text-center">
      {children}
    </div>
  )
}
