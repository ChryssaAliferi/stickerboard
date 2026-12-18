import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { createBoard } from '../lib/boards'
import { setStoredDisplayName } from '../lib/storage'
import { YourBoards } from '../components/YourBoards'

export function Landing() {
  const auth = useAuth()
  const navigate = useNavigate()
  const [boardName, setBoardName] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleCreate(e: FormEvent) {
    e.preventDefault()
    if (auth.status !== 'ready' || !auth.session) return
    if (!boardName.trim() || !displayName.trim()) return
    setSubmitting(true)
    setError(null)
    try {
      const trimmedName = displayName.trim()
      const board = await createBoard(
        boardName.trim(),
        auth.session.user.id,
        trimmedName,
      )
      setStoredDisplayName(trimmedName)
      navigate(`/b/${board.slug}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create board')
      setSubmitting(false)
    }
  }

  if (auth.status === 'unconfigured') {
    return (
      <Status message="Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local." />
    )
  }
  if (auth.status === 'error') {
    return <Status message={auth.message} />
  }
  if (auth.status === 'loading') {
    return <Status message="Signing in…" />
  }

  return (
    <div className="mx-auto max-w-md px-6 py-20">
      <div className="mb-8 flex flex-col items-center gap-4">
        <div className="bg-sticker-product shadow-sticker flex h-16 w-16 -rotate-3 items-center justify-center rounded-lg">
          <span className="text-3xl">💡</span>
        </div>
        <p className="text-text-muted text-xs font-semibold tracking-widest uppercase">
          Stickerboard
        </p>
      </div>
      {auth.session && <YourBoards userId={auth.session.user.id} />}

      <h1 className="text-text-primary mb-2 text-center text-3xl font-bold">
        Start a new board
      </h1>
      <p className="text-text-secondary mb-8 text-center">
        Drop ideas as stickers, vote, and brainstorm together — in real time.
      </p>

      <form onSubmit={handleCreate} className="flex flex-col gap-5">
        <Field label="Board name">
          <input
            type="text"
            value={boardName}
            onChange={(e) => setBoardName(e.target.value)}
            placeholder="e.g. Q2 Product Retro"
            maxLength={80}
            className="border-border-soft bg-surface-card focus:border-accent w-full rounded-md border px-4 py-3 outline-none"
          />
        </Field>
        <Field label="Your display name">
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="e.g. Maya"
            maxLength={40}
            className="border-border-soft bg-surface-card focus:border-accent w-full rounded-md border px-4 py-3 outline-none"
          />
        </Field>
        {error && <p className="text-danger text-sm">{error}</p>}
        <button
          type="submit"
          disabled={submitting || !boardName.trim() || !displayName.trim()}
          className="rounded-pill bg-surface-inverse text-surface-page px-6 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? 'Creating…' : 'Create board'}
        </button>
      </form>
    </div>
  )
}

function Field({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-text-secondary text-sm font-medium">{label}</span>
      {children}
    </label>
  )
}

function Status({ message }: { message: string }) {
  return (
    <div className="text-text-secondary mx-auto max-w-md px-6 py-20 text-center">
      {message}
    </div>
  )
}
