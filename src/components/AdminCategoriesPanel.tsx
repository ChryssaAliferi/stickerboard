import { useEffect, useState, type FormEvent } from 'react'
import {
  createCategory,
  deleteCategory,
  listCategories,
  reorderCategories,
  updateCategory,
  type Category,
} from '../lib/categories'

const COLORS = [
  '#EFE89B',
  '#B5EFE9',
  '#F8B5B5',
  '#FBC2B0',
  '#B7DBF5',
  '#B8DCC4',
]

export function AdminCategoriesPanel({ boardId }: { boardId: string }) {
  const [cats, setCats] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [newName, setNewName] = useState('')
  const [newColor, setNewColor] = useState(COLORS[0])

  useEffect(() => {
    let cancelled = false
    listCategories(boardId)
      .then((rows) => {
        if (!cancelled) {
          setCats(rows)
          setLoading(false)
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Load failed')
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [boardId])

  async function refresh() {
    setCats(await listCategories(boardId))
  }

  async function handleAdd(e: FormEvent) {
    e.preventDefault()
    if (!newName.trim()) return
    setError(null)
    try {
      await createCategory({
        boardId,
        name: newName.trim(),
        color: newColor,
      })
      setNewName('')
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add')
    }
  }

  async function handleRename(id: string, name: string) {
    if (!name.trim()) return
    setError(null)
    try {
      await updateCategory(id, { name: name.trim() })
      setEditingId(null)
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to rename')
    }
  }

  async function handleColor(id: string, color: string) {
    setError(null)
    try {
      await updateCategory(id, { color })
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
    }
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`Delete "${name}"?`)) return
    setError(null)
    try {
      await deleteCategory(id)
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete')
    }
  }

  async function handleMove(id: string, direction: -1 | 1) {
    const idx = cats.findIndex((c) => c.id === id)
    const target = idx + direction
    if (idx < 0 || target < 0 || target >= cats.length) return
    const next = [...cats]
    ;[next[idx], next[target]] = [next[target], next[idx]]
    setCats(next)
    try {
      await reorderCategories(next.map((c) => c.id))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reorder')
      await refresh()
    }
  }

  if (loading) return <p className="text-text-secondary">Loading…</p>

  return (
    <div>
      <h2 className="text-text-primary mb-1 text-2xl font-bold">Categories</h2>
      <p className="text-text-secondary mb-6 text-sm">
        Manage the columns visible on this board. Categories with stickers must
        be emptied before they can be deleted.
      </p>

      {error && (
        <p className="bg-danger/10 text-danger mb-4 rounded-md px-3 py-2 text-sm">
          {error}
        </p>
      )}

      <ul className="mb-8 flex flex-col gap-2">
        {cats.map((c, i) => (
          <li
            key={c.id}
            className="bg-surface-muted flex items-center gap-3 rounded-md px-4 py-3"
          >
            <ColorSwatch
              value={c.color}
              onChange={(color) => handleColor(c.id, color)}
            />
            {editingId === c.id ? (
              <RenameField
                initial={c.name}
                onSubmit={(name) => handleRename(c.id, name)}
                onCancel={() => setEditingId(null)}
              />
            ) : (
              <span className="text-text-primary flex-1 text-sm font-medium">
                {c.name}
              </span>
            )}
            <div className="flex items-center gap-1">
              <IconButton
                disabled={i === 0}
                aria-label="Move up"
                onClick={() => handleMove(c.id, -1)}
              >
                ↑
              </IconButton>
              <IconButton
                disabled={i === cats.length - 1}
                aria-label="Move down"
                onClick={() => handleMove(c.id, 1)}
              >
                ↓
              </IconButton>
              <IconButton
                aria-label="Rename"
                onClick={() => setEditingId(c.id)}
              >
                Rename
              </IconButton>
              <IconButton
                aria-label="Delete"
                onClick={() => handleDelete(c.id, c.name)}
              >
                Delete
              </IconButton>
            </div>
          </li>
        ))}
      </ul>

      <form
        onSubmit={handleAdd}
        className="border-border-soft bg-surface-card flex flex-col gap-3 rounded-md border p-4"
      >
        <h3 className="text-text-primary text-sm font-semibold">
          Add a category
        </h3>
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Category name"
            maxLength={40}
            className="border-border-soft bg-surface-muted focus:border-accent flex-1 rounded-md border px-3 py-2 text-sm outline-none"
          />
          <div className="flex items-center gap-1">
            {COLORS.map((c) => (
              <button
                type="button"
                key={c}
                onClick={() => setNewColor(c)}
                className={`h-6 w-6 rounded-full ${
                  c === newColor
                    ? 'ring-text-primary ring-offset-surface-card ring-2 ring-offset-2'
                    : ''
                }`}
                style={{ backgroundColor: c }}
                aria-label={`Pick ${c}`}
              />
            ))}
          </div>
          <button
            type="submit"
            disabled={!newName.trim()}
            className="rounded-pill bg-surface-inverse text-surface-page px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
          >
            Add
          </button>
        </div>
      </form>
    </div>
  )
}

function ColorSwatch({
  value,
  onChange,
}: {
  value: string
  onChange: (c: string) => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <div className="relative">
      <button
        type="button"
        aria-label="Change color"
        className="ring-text-primary/15 h-5 w-5 rounded-full ring-1"
        style={{ backgroundColor: value }}
        onClick={() => setOpen((v) => !v)}
      />
      {open && (
        <div className="border-border-soft bg-surface-card shadow-sticker absolute top-full left-0 z-10 mt-1 flex gap-1 rounded-md border p-2">
          {COLORS.map((c) => (
            <button
              type="button"
              key={c}
              className="h-5 w-5 rounded-full"
              style={{ backgroundColor: c }}
              onClick={() => {
                onChange(c)
                setOpen(false)
              }}
              aria-label={`Use ${c}`}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function RenameField({
  initial,
  onSubmit,
  onCancel,
}: {
  initial: string
  onSubmit: (name: string) => void
  onCancel: () => void
}) {
  const [val, setVal] = useState(initial)
  return (
    <form
      className="flex-1"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit(val)
      }}
    >
      <input
        autoFocus
        type="text"
        value={val}
        onChange={(e) => setVal(e.target.value)}
        onBlur={onCancel}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onCancel()
        }}
        maxLength={40}
        className="border-border-soft bg-surface-card focus:border-accent w-full rounded-md border px-3 py-1 text-sm outline-none"
      />
    </form>
  )
}

function IconButton({
  children,
  disabled,
  onClick,
  ...rest
}: {
  children: React.ReactNode
  disabled?: boolean
  onClick: () => void
  ['aria-label']: string
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={rest['aria-label']}
      className="text-text-secondary hover:bg-surface-card hover:text-text-primary rounded-md px-2 py-1 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-30"
    >
      {children}
    </button>
  )
}
