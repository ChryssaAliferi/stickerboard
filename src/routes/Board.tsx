import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  DndContext,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  closestCorners,
  type DragEndEvent,
} from '@dnd-kit/core'
import { useAuth } from '../hooks/useAuth'
import { useRealtimeStickers } from '../hooks/useRealtimeStickers'
import { useRealtimeReactions } from '../hooks/useRealtimeReactions'
import { useRealtimeBoard } from '../hooks/useRealtimeBoard'
import { usePresence } from '../hooks/usePresence'
import {
  getBoardBySlug,
  getMembership,
  joinBoardAsUser,
  touchBoardVisit,
  setBoardBlind,
  updateOwnDisplayName,
  type Board as BoardRow,
  type Membership,
} from '../lib/boards'
import { listCategories, type Category } from '../lib/categories'
import {
  createSticker,
  deleteSticker,
  listStickers,
  persistStickerMove,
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
import { MobileCategoryTabs } from '../components/MobileCategoryTabs'
import { BoardSkeleton } from '../components/Skeleton'
import { useToast } from '../hooks/useToast'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { getStoredDisplayName, setStoredDisplayName } from '../lib/storage'

// Supabase rejects with a PostgrestError plain object (not an Error
// instance), so `err instanceof Error` would drop the real message and
// always fall through to the generic fallback.
function errorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error) return err.message
  if (
    typeof err === 'object' &&
    err !== null &&
    'message' in err &&
    typeof (err as { message: unknown }).message === 'string'
  ) {
    return (err as { message: string }).message
  }
  return fallback
}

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
  const { showToast } = useToast()
  const [load, setLoad] = useState<LoadState>({ status: 'loading' })
  const [stickers, setStickers] = useState<Sticker[]>([])
  const [reactions, setReactions] = useState<Reaction[]>([])
  const [displayName, setDisplayName] = useState<string | null>(
    getStoredDisplayName(),
  )
  const [dialog, setDialog] = useState<DialogState>({ kind: 'closed' })
  const [activeMobileCat, setActiveMobileCat] = useState<string | null>(null)
  const [blindBusy, setBlindBusy] = useState(false)

  const userId =
    auth.status === 'ready' && auth.session ? auth.session.user.id : null
  const boardId = load.status === 'ready' ? load.board.id : null
  const isMobile = useMediaQuery('(max-width: 767px)')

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
          await joinBoardAsUser(
            board.id,
            auth.session.user.id,
            getStoredDisplayName(),
          )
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
        // Fire-and-forget: "Your boards" on the landing page sorts by this.
        touchBoardVisit(board.id).catch(() => {})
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
          message: errorMessage(err, 'Failed to load board'),
        })
      }
    }

    run()
    return () => {
      cancelled = true
    }
  }, [auth, slug])

  useRealtimeBoard(boardId, (board) => {
    setLoad((prev) => (prev.status === 'ready' ? { ...prev, board } : prev))
  })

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
    if (load.status === 'ready' && userId) {
      updateOwnDisplayName(load.board.id, userId, name).catch((err) => {
        console.error('failed to persist display name on membership', err)
      })
    }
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
    try {
      await deleteSticker(sticker.id)
    } catch (err) {
      showToast(errorMessage(err, 'Failed to delete sticker'), 'error')
    }
  }

  async function handleToggleReaction(stickerId: string, type: ReactionType) {
    if (!userId) return
    try {
      await toggleReaction({ stickerId, userId, type })
    } catch (err) {
      showToast(errorMessage(err, 'Reaction failed'), 'error')
    }
  }

  async function handleToggleBlind() {
    if (load.status !== 'ready' || blindBusy) return
    // Gate re-entry so rapid clicks during realtime lag don't read a
    // stale is_blind from the closure and fire duplicate / wrong-direction
    // updates. After the server confirms, optimistically apply the new
    // value locally so a follow-up click sees fresh state immediately.
    setBlindBusy(true)
    const targetBoardId = load.board.id
    const next = !load.board.is_blind
    try {
      await setBoardBlind(targetBoardId, next)
      setLoad((prev) =>
        prev.status === 'ready' && prev.board.id === targetBoardId
          ? { ...prev, board: { ...prev.board, is_blind: next } }
          : prev,
      )
    } catch (err) {
      showToast(errorMessage(err, 'Failed to update blind mode'), 'error')
    } finally {
      setBlindBusy(false)
    }
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 200, tolerance: 6 },
    }),
  )

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over) return

    const draggedId = String(active.id)
    if (draggedId === String(over.id)) return

    const dragged = stickers.find((s) => s.id === draggedId)
    if (!dragged) return

    const fromCategoryId = dragged.category_id
    let toCategoryId: string
    let toIndex: number

    const overId = String(over.id)
    if (overId.startsWith('column:')) {
      toCategoryId = overId.slice('column:'.length)
      toIndex = stickers.filter((s) => s.category_id === toCategoryId).length
      if (fromCategoryId === toCategoryId) toIndex = Math.max(0, toIndex - 1)
    } else {
      const overSticker = stickers.find((s) => s.id === overId)
      if (!overSticker) return
      toCategoryId = overSticker.category_id
      const destBefore = stickers
        .filter((s) => s.category_id === toCategoryId)
        .sort((a, b) => a.position - b.position)
      toIndex = destBefore.findIndex((s) => s.id === overId)
    }

    const sourceList = stickers
      .filter((s) => s.category_id === fromCategoryId && s.id !== draggedId)
      .sort((a, b) => a.position - b.position)

    const destBaseline =
      fromCategoryId === toCategoryId
        ? sourceList
        : stickers
            .filter((s) => s.category_id === toCategoryId)
            .sort((a, b) => a.position - b.position)

    const newDest = [
      ...destBaseline.slice(0, toIndex),
      dragged,
      ...destBaseline.slice(toIndex),
    ]

    // Optimistic local update
    setStickers((prev) =>
      prev.map((s) => {
        if (s.id === draggedId) {
          return {
            ...s,
            category_id: toCategoryId,
            position: newDest.findIndex((x) => x.id === draggedId),
          }
        }
        const inSource =
          fromCategoryId !== toCategoryId &&
          s.category_id === fromCategoryId &&
          sourceList.some((x) => x.id === s.id)
        if (inSource) {
          return { ...s, position: sourceList.findIndex((x) => x.id === s.id) }
        }
        const inDest = newDest.some((x) => x.id === s.id)
        if (inDest) {
          return { ...s, position: newDest.findIndex((x) => x.id === s.id) }
        }
        return s
      }),
    )

    try {
      await persistStickerMove({
        stickerId: draggedId,
        toCategoryId,
        sourceColumnIds:
          fromCategoryId === toCategoryId ? null : sourceList.map((s) => s.id),
        destColumnIds: newDest.map((s) => s.id),
      })
    } catch (err) {
      console.error('move failed', err)
      showToast(errorMessage(err, 'Move failed — reverting'), 'error')
      // Realtime will reconcile from authoritative server state.
    }
  }

  if (auth.status === 'unconfigured') {
    return <Centered>Supabase is not configured.</Centered>
  }
  if (auth.status === 'error') return <Centered>{auth.message}</Centered>
  if (auth.status === 'loading' || load.status === 'loading') {
    return <BoardSkeleton />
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
  const isAdmin = membership.role === 'admin'
  const isLocked = board.is_locked
  const isBlind = board.is_blind
  const canWrite = isAdmin || !isLocked
  const activeCatId =
    activeMobileCat && categories.some((c) => c.id === activeMobileCat)
      ? activeMobileCat
      : (categories[0]?.id ?? null)

  return (
    <>
      {isLocked && (
        <div className="bg-surface-inverse text-surface-page">
          <div className="mx-auto flex max-w-[1440px] items-center gap-3 px-6 py-2 text-sm">
            <span className="rounded-pill bg-sticker-product text-text-primary px-2 py-0.5 text-xs font-semibold">
              Locked
            </span>
            <span>
              {isAdmin
                ? "You've locked this board. Visitors can read but can't edit."
                : 'This board is locked by an admin. Read-only mode.'}
            </span>
          </div>
        </div>
      )}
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
            <BlindIndicator
              isBlind={isBlind}
              isAdmin={isAdmin}
              busy={blindBusy}
              onToggle={handleToggleBlind}
            />
            <PresenceStack present={present} />
            {isAdmin && (
              <Link
                to={`/b/${board.slug}/admin`}
                className="rounded-pill border-border-soft bg-surface-card text-text-primary border px-4 py-2 text-sm font-medium"
              >
                Admin panel
              </Link>
            )}
            {displayName && categories[0] && canWrite && (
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

      {isMobile && activeCatId && (
        <div className="border-border-soft bg-surface-card border-b px-6">
          <MobileCategoryTabs
            categories={categories}
            stickers={stickers}
            activeId={activeCatId}
            onSelect={setActiveMobileCat}
          />
        </div>
      )}

      <div className="mx-auto w-full max-w-[1440px] px-6 py-6">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragEnd={handleDragEnd}
        >
          {isMobile ? (
            activeCatId &&
            (() => {
              const cat = categories.find((c) => c.id === activeCatId)
              if (!cat) return null
              return (
                <div id={`tabpanel-${cat.id}`} role="tabpanel">
                  <CategoryColumn
                    category={cat}
                    stickers={stickers
                      .filter((s) => s.category_id === cat.id)
                      .sort((a, b) => a.position - b.position)}
                    reactionsByStickerId={reactionsByStickerId}
                    currentUserId={userId}
                    isAdmin={isAdmin}
                    isLocked={isLocked}
                    isBlind={isBlind}
                    onAdd={(categoryId) =>
                      setDialog({ kind: 'create', categoryId })
                    }
                    onEdit={(sticker) => setDialog({ kind: 'edit', sticker })}
                    onDelete={handleDelete}
                    onToggleReaction={handleToggleReaction}
                  />
                </div>
              )
            })()
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
              {categories.map((cat) => (
                <CategoryColumn
                  key={cat.id}
                  category={cat}
                  stickers={stickers
                    .filter((s) => s.category_id === cat.id)
                    .sort((a, b) => a.position - b.position)}
                  reactionsByStickerId={reactionsByStickerId}
                  currentUserId={userId}
                  isAdmin={isAdmin}
                  isLocked={isLocked}
                  isBlind={isBlind}
                  onAdd={(categoryId) =>
                    setDialog({ kind: 'create', categoryId })
                  }
                  onEdit={(sticker) => setDialog({ kind: 'edit', sticker })}
                  onDelete={handleDelete}
                  onToggleReaction={handleToggleReaction}
                />
              ))}
            </div>
          )}
        </DndContext>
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
          asAdmin={isAdmin && dialog.sticker.author_id !== userId}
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

function EyeIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4"
      aria-hidden="true"
    >
      <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

function EyeOffIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4"
      aria-hidden="true"
    >
      <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
      <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
      <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
      <path d="m2 2 20 20" />
    </svg>
  )
}

function BlindIndicator({
  isBlind,
  isAdmin,
  busy,
  onToggle,
}: {
  isBlind: boolean
  isAdmin: boolean
  busy: boolean
  onToggle: () => void
}) {
  const Icon = isBlind ? EyeOffIcon : EyeIcon
  const visitorTitle = isBlind
    ? 'Other stickers are hidden until the host reveals them.'
    : 'All stickers are visible.'
  const visitorLabel = isBlind ? 'Hidden' : 'Visible'
  const adminLabel = isBlind ? 'Blind' : 'Visible'

  if (isAdmin) {
    return (
      <button
        type="button"
        onClick={onToggle}
        disabled={busy}
        aria-pressed={isBlind}
        title={
          isBlind
            ? 'Blind mode is on. Click to reveal stickers for everyone.'
            : 'Blind mode is off. Click to hide other stickers from visitors.'
        }
        className={`rounded-pill flex items-center gap-1.5 px-3 py-1.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
          isBlind
            ? 'bg-surface-inverse text-surface-page'
            : 'border-border-soft bg-surface-card text-text-primary border'
        }`}
      >
        <Icon />
        <span>{adminLabel}</span>
      </button>
    )
  }

  return (
    <span
      className="rounded-pill border-border-soft bg-surface-card text-text-secondary flex items-center gap-1.5 border px-3 py-1.5 text-sm font-medium"
      title={visitorTitle}
      aria-label={`Blind mode ${isBlind ? 'on' : 'off'}: ${visitorTitle}`}
    >
      <Icon />
      <span>{visitorLabel}</span>
    </span>
  )
}
