import { useState, type FormEvent } from 'react'

type Props = {
  boardName: string
  onSubmit: (name: string) => void
}

export function DisplayNameDialog({ boardName, onSubmit }: Props) {
  const [name, setName] = useState('')

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return
    onSubmit(trimmed)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-6">
      <form
        onSubmit={handleSubmit}
        className="bg-surface-card w-full max-w-md rounded-[var(--radius-lg)] p-8 shadow-[0_8px_32px_rgb(0_0_0_/_0.2)]"
      >
        <p className="text-text-muted mb-1 text-xs font-semibold tracking-widest uppercase">
          Joining
        </p>
        <h1 className="text-text-primary mb-2 text-2xl font-bold">
          {boardName}
        </h1>
        <p className="text-text-secondary mb-6 text-sm">
          Pick a name so others know who's posting.
        </p>
        <label className="text-text-secondary mb-2 block text-sm font-medium">
          Your display name
        </label>
        <input
          type="text"
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={40}
          placeholder="e.g. Maya"
          className="border-border-soft bg-surface-muted text-text-primary focus:border-accent mb-6 w-full rounded-[var(--radius-md)] border px-4 py-3 text-base outline-none"
        />
        <button
          type="submit"
          disabled={!name.trim()}
          className="rounded-pill bg-surface-inverse text-surface-page w-full px-6 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
        >
          Join board
        </button>
      </form>
    </div>
  )
}
