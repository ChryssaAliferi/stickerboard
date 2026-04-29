import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useRealtimeStickers } from '../hooks/useRealtimeStickers'
import { useRealtimeReactions } from '../hooks/useRealtimeReactions'
import { usePresence } from '../hooks/usePresence'
import {
  getBoardBySlug,
  getMembership,
  joinBoardAsUser,
  type Board as BoardRow,
  type Membership,
} from '../lib/boards'
import { listCategories, type Category } from '../lib/categories'
import {
  createSticker,
  deleteSticker,
  listStickers,
  updateSticker,
  type Sticker,
} from '../lib/stickers'
import {
  listReactions,
  toggleReaction,
  type Reaction,
  type ReactionType,
} from '../lib/reactions'
import { CategoryColumn } from '../components/CategoryColumn'
import { StickerDialog } from '../components/StickerDialog'
import { DisplayNameDialog } from '../components/DisplayNameDialog'
import { PresenceStack } from '../components/PresenceStack'
import { getStoredDisplayName, setStoredDisplayName } from '../lib/storage'

type LoadState =
  | { status: 'loading' }
  | { status: 'not-found' }
  | { status: 'error'; message: string }
  | {
      status: 'ready'
      board: BoardRow
      membership: Membership
      categories: Category[]
    }

type DialogState =
  | { kind: 'closed' }
  | { kind: 'create'; categoryId: string }
  | { kind: 'edit'; sticker: Sticker }

export function Board() {
  const { slug } = useParams<{ slug: string }>()
  const auth = useAuth()
  const [load, setLoad] = useState<LoadState>({ status: 'loading' })
  const [stickers, setStickers] = useState<Sticker[]>([])
  const [reactions, setReactions] = useState<Reaction[]>([])
  const [displayName, setDisplayName] = useState<string | null>(
    getStoredDisplayName(),
  )
  const [dialog, setDialog] = useState<DialogState>({ kind: 'closed' })

  const userId =
    auth.status === 'ready' && auth.session ? auth.session.user.id : null
  const boardId = load.status === 'ready' ? load.board.id : null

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
          setLoad({
            status: 'error',
            message: 'Could not register membership',
          })
          return
        }
        const [cats, sticks, reacts] = await Promise.all([
          listCategories(board.id),
          listStickers(board.id),
          listReactions(board.id),
        ])
        if (cancelled) return
        setLoad({ status: 'ready', board, membership, categories: cats })
        setStickers(sticks)
        setReactions(reacts)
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

  useRealtimeStickers(boardId, {
    onInsert: (sticker) =>
      setStickers((prev) =>
        prev.some((s) => s.id === sticker.id) ? prev : [sticker, ...prev],
      ),
    onUpdate: (sticker) =>
      setStickers((prev) =>
        prev.map((s) => (s.id === sticker.id ? sticker : s)),
      ),
    onDelete: (id) => setStickers((prev) => prev.filter((s) => s.id !== id)),
  })

  useRealtimeReactions(boardId, {
    onInsert: (reaction) =>
      setReactions((prev) =>
        prev.some((r) => r.id === reaction.id) ? prev : [...prev, reaction],
      ),
    onDelete: (id) => setReactions((prev) => prev.filter((r) => r.id !== id)),
  })

  const reactionsByStickerId = useMemo(() => {
    const map = new Map<string, Reaction[]>()
    for (const r of reactions) {
      const list = map.get(r.sticker_id)
      if (list) list.push(r)
      else map.set(r.sticker_id, [r])
    }
    return map
  }, [reactions])

  const present = usePresence(boardId, userId, displayName)

  function handleNameSubmit(name: string) {
    setStoredDisplayName(name)
    setDisplayName(name)
  }

  async function handleCreate(input: {
    title: string
    description: string
    categoryId: string
  }) {
    if (load.status !== 'ready' || !userId || !displayName) return
    await createSticker({
      boardId: load.board.id,
      categoryId: input.categoryId,
      title: input.title,
      description: input.description || undefined,
      authorId: userId,
      authorName: displayName,
    })
    setDialog({ kind: 'closed' })
  }

  async function handleEdit(input: {
    title: string
    description: string
    categoryId: string
  }) {
    if (load.status !== 'ready' || dialog.kind !== 'edit') return
    await updateSticker(dialog.sticker.id, {
      title: input.title,
      description: input.description || null,
      categoryId: input.categoryId,
    })
    setDialog({ kind: 'closed' })
  }

  async function handleDelete(sticker: Sticker) {
    if (load.status !== 'ready') return
    if (!confirm(`Delete "${sticker.title}"?`)) return
    await deleteSticker(sticker.id)
  }

  async function handleToggleReaction(stickerId: string, type: ReactionType) {
    if (!userId) return
    await toggleReaction({ stickerId, userId, type })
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
  if (load.status === 'error') return <Centered>{load.message}</Centered>

  const { board, membership, categories } = load

  return (
    <>
      <div className="border-border-soft bg-surface-card border-b px-6 py-4">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-text-primary truncate text-lg font-semibold">
              {board.name}
            </h1>
            <p className="text-text-muted text-xs">
              /b/{board.slug} · you are <strong>{membership.role}</strong>
              {displayName ? ` · ${displayName}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <PresenceStack present={present} />
            {membership.role === 'admin' && (
              <Link
                to={`/b/${board.slug}/admin`}
                className="rounded-pill border-border-soft bg-surface-card text-text-primary border px-4 py-2 text-sm font-medium"
              >
                Admin panel
              </Link>
            )}
            {displayName && categories[0] && (
              <button
                type="button"
                onClick={() =>
                  setDialog({ kind: 'create', categoryId: categories[0].id })
                }
                className="rounded-pill bg-surface-inverse text-surface-page px-4 py-2 text-sm font-semibold"
              >
                + Add sticker
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-[1440px] px-6 py-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {categories.map((cat) => (
            <CategoryColumn
              key={cat.id}
              category={cat}
              stickers={stickers.filter((s) => s.category_id === cat.id)}
              reactionsByStickerId={reactionsByStickerId}
              currentUserId={userId}
              onAdd={(categoryId) => setDialog({ kind: 'create', categoryId })}
              onEdit={(sticker) => setDialog({ kind: 'edit', sticker })}
              onDelete={handleDelete}
              onToggleReaction={handleToggleReaction}
            />
          ))}
        </div>
      </div>

      {!displayName && (
        <DisplayNameDialog boardName={board.name} onSubmit={handleNameSubmit} />
      )}

      {dialog.kind === 'create' && displayName && (
        <StickerDialog
          mode={{ kind: 'create', categoryId: dialog.categoryId }}
          categories={categories}
          onCancel={() => setDialog({ kind: 'closed' })}
          onSubmit={handleCreate}
        />
      )}
      {dialog.kind === 'edit' && (
        <StickerDialog
          mode={{ kind: 'edit', sticker: dialog.sticker }}
          categories={categories}
          onCancel={() => setDialog({ kind: 'closed' })}
          onSubmit={handleEdit}
        />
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
