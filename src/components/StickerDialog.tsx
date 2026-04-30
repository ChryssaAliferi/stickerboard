import { useEffect, useState, type FormEvent } from 'react'
import type { Category } from '../lib/categories'
import type { Sticker } from '../lib/stickers'

type Mode =
  | { kind: 'create'; categoryId: string }
  | { kind: 'edit'; sticker: Sticker }

type Props = {
  mode: Mode
  categories: Category[]
  /** When true and mode is 'edit', shows the admin-moderation banner. */
  asAdmin?: boolean
  onCancel: () => void
  onSubmit: (input: {
    title: string
    description: string
    categoryId: string
  }) => Promise<void>
}

function ShieldIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4 shrink-0"
      aria-hidden="true"
    >
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
    </svg>
  )
}

export function StickerDialog({
  mode,
  categories,
  asAdmin,
  onCancel,
  onSubmit,
}: Props) {
  const initial = mode.kind === 'edit' ? mode.sticker : null

  const [title, setTitle] = useState(initial?.title ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [categoryId, setCategoryId] = useState(
    initial?.category_id ?? (mode.kind === 'create' ? mode.categoryId : ''),
  )
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!title.trim() || !categoryId) return
    setSubmitting(true)
    setError(null)
    try {
      await onSubmit({
        title: title.trim(),
        description: description.trim(),
        categoryId,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save')
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-6">
      <form
        onSubmit={handleSubmit}
        className="bg-surface-card w-full max-w-xl rounded-lg p-6 shadow-[0_8px_32px_rgb(0_0_0_/_0.2)]"
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-text-primary text-lg font-semibold">
            {mode.kind === 'create' ? 'Add a sticker' : 'Edit sticker'}
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onCancel}
            className="text-text-muted hover:text-text-primary"
          >
            ✕
          </button>
        </div>

        {asAdmin && mode.kind === 'edit' && (
          <div className="mb-4 flex items-center gap-2 rounded-md border border-[#F0D9A0] bg-[#FFF7E6] px-3 py-2 text-sm text-[#7A5500]">
            <ShieldIcon />
            <span>Editing as admin — author will not change</span>
          </div>
        )}

        <label className="mb-4 block">
          <span className="text-text-secondary mb-1 block text-sm font-medium">
            Title
          </span>
          <input
            type="text"
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            placeholder="What's the idea?"
            className="border-border-soft bg-surface-muted focus:border-accent w-full rounded-md border px-4 py-3 outline-none"
          />
        </label>

        <label className="mb-4 block">
          <span className="text-text-secondary mb-1 block text-sm font-medium">
            Description (optional)
          </span>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={500}
            rows={3}
            placeholder="A few words of context"
            className="border-border-soft bg-surface-muted focus:border-accent w-full resize-none rounded-md border px-4 py-3 outline-none"
          />
        </label>

        <fieldset className="mb-6">
          <legend className="text-text-secondary mb-2 text-sm font-medium">
            Category
          </legend>
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => {
              const selected = c.id === categoryId
              return (
                <button
                  type="button"
                  key={c.id}
                  onClick={() => setCategoryId(c.id)}
                  className={`rounded-pill flex items-center gap-2 border px-3 py-1.5 text-sm ${
                    selected
                      ? 'text-text-primary border-transparent'
                      : 'border-border-soft bg-surface-card text-text-secondary'
                  }`}
                  style={selected ? { backgroundColor: c.color } : undefined}
                >
                  <span
                    className="block h-2 w-2 rounded-full"
                    style={{ backgroundColor: c.color }}
                  />
                  {c.name}
                </button>
              )
            })}
          </div>
        </fieldset>

        {error && <p className="text-danger mb-4 text-sm">{error}</p>}

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-pill border-border-soft bg-surface-card text-text-primary border px-5 py-2 text-sm font-medium"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || !title.trim() || !categoryId}
            className="rounded-pill bg-surface-inverse text-surface-page px-5 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting
              ? 'Saving…'
              : mode.kind === 'create'
                ? 'Save sticker'
                : 'Save changes'}
          </button>
        </div>
      </form>
    </div>
  )
}
