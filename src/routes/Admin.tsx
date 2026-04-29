import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import {
  getBoardBySlug,
  getMembership,
  type Board as BoardRow,
  type Membership,
} from '../lib/boards'
import { AdminCategoriesPanel } from '../components/AdminCategoriesPanel'
import { AdminMembersPanel } from '../components/AdminMembersPanel'
import { AdminExportPanel } from '../components/AdminExportPanel'
import { AdminSettingsPanel } from '../components/AdminSettingsPanel'

type LoadState =
  | { status: 'loading' }
  | { status: 'forbidden' }
  | { status: 'not-found' }
  | { status: 'error'; message: string }
  | { status: 'ready'; board: BoardRow; membership: Membership }

type Tab = 'categories' | 'members' | 'settings' | 'export'

export function Admin() {
  const { slug } = useParams<{ slug: string }>()
  const auth = useAuth()
  const [load, setLoad] = useState<LoadState>({ status: 'loading' })
  const [tab, setTab] = useState<Tab>('categories')

  useEffect(() => {
    if (auth.status !== 'ready' || !auth.session || !slug) return
    let cancelled = false

    async function run() {
      if (auth.status !== 'ready' || !auth.session) return
      try {
        const board = await getBoardBySlug(slug!)
        if (cancelled) return
        if (!board) return setLoad({ status: 'not-found' })
        const membership = await getMembership(board.id, auth.session.user.id)
        if (cancelled) return
        if (!membership || membership.role !== 'admin') {
          return setLoad({ status: 'forbidden' })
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
  if (load.status === 'not-found') return <Centered>Board not found.</Centered>
  if (load.status === 'error') return <Centered>{load.message}</Centered>

  const { board, membership } = load
  const userId = auth.session?.user.id ?? ''

  return (
    <div className="mx-auto flex w-full max-w-[1200px] gap-8 px-6 py-8">
      <aside className="hidden w-56 shrink-0 flex-col gap-1 md:flex">
        <p className="text-text-muted mb-2 text-xs font-semibold tracking-widest uppercase">
          Manage
        </p>
        <NavBtn
          active={tab === 'categories'}
          onClick={() => setTab('categories')}
        >
          Categories
        </NavBtn>
        <NavBtn active={tab === 'members'} onClick={() => setTab('members')}>
          Members
        </NavBtn>
        <NavBtn active={tab === 'settings'} onClick={() => setTab('settings')}>
          Board settings
        </NavBtn>
        <NavBtn active={tab === 'export'} onClick={() => setTab('export')}>
          Export
        </NavBtn>
        <div className="mt-6">
          <Link
            to={`/b/${board.slug}`}
            className="text-text-secondary hover:bg-surface-muted hover:text-text-primary block rounded-md px-3 py-2 text-sm"
          >
            ← Back to board
          </Link>
        </div>
      </aside>

      <section className="min-w-0 flex-1">
        <div className="mb-4 flex items-center gap-2 md:hidden">
          <select
            value={tab}
            onChange={(e) => setTab(e.target.value as Tab)}
            className="border-border-soft bg-surface-card rounded-md border px-3 py-2 text-sm"
          >
            <option value="categories">Categories</option>
            <option value="members">Members</option>
            <option value="settings">Board settings</option>
            <option value="export">Export</option>
          </select>
          <Link to={`/b/${board.slug}`} className="text-text-secondary text-sm">
            ← Board
          </Link>
        </div>
        {tab === 'categories' && <AdminCategoriesPanel boardId={board.id} />}
        {tab === 'members' && (
          <AdminMembersPanel
            boardId={board.id}
            currentUserId={userId || membership.user_id}
          />
        )}
        {tab === 'settings' && <AdminSettingsPanel initialBoard={board} />}
        {tab === 'export' && (
          <AdminExportPanel boardId={board.id} boardSlug={board.slug} />
        )}
      </section>
    </div>
  )
}

function NavBtn({
  active,
  disabled,
  children,
  onClick,
}: {
  active?: boolean
  disabled?: boolean
  children: React.ReactNode
  onClick?: () => void
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`rounded-md px-3 py-2 text-left text-sm font-medium transition-colors ${
        active
          ? 'bg-surface-inverse text-surface-page'
          : disabled
            ? 'text-text-muted cursor-not-allowed'
            : 'text-text-secondary hover:bg-surface-muted hover:text-text-primary'
      }`}
    >
      {children}
    </button>
  )
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-text-secondary mx-auto max-w-md px-6 py-20 text-center">
      {children}
    </div>
  )
}
