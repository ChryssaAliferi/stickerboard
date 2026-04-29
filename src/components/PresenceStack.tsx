import type { Presence } from '../hooks/usePresence'

const AVATAR_COLORS = [
  '#A881C2',
  '#3FA66F',
  '#D9A53F',
  '#5C8CD6',
  '#D26E91',
  '#8AAE5C',
]

function colorFor(seed: string): string {
  let h = 0
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0
  return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length]
}

function initialOf(name: string): string {
  return name.trim().charAt(0).toUpperCase() || '?'
}

export function PresenceStack({
  present,
  max = 4,
}: {
  present: Presence[]
  max?: number
}) {
  if (present.length === 0) return null
  const visible = present.slice(0, max)
  const overflow = present.length - visible.length

  return (
    <div className="flex items-center gap-2">
      <div className="flex -space-x-2">
        {visible.map((p) => (
          <span
            key={p.user_id}
            title={p.display_name}
            className="border-surface-card flex h-7 w-7 items-center justify-center rounded-full border-2 text-[11px] font-semibold text-white"
            style={{ backgroundColor: colorFor(p.display_name) }}
          >
            {initialOf(p.display_name)}
          </span>
        ))}
        {overflow > 0 && (
          <span className="border-surface-card bg-surface-muted text-text-secondary flex h-7 w-7 items-center justify-center rounded-full border-2 text-[11px] font-semibold">
            +{overflow}
          </span>
        )}
      </div>
      <span className="text-text-muted hidden text-xs sm:inline">
        {present.length} online
      </span>
    </div>
  )
}
