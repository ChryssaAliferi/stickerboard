import type { Sticker } from '../lib/stickers'
import type { Reaction, ReactionType } from '../lib/reactions'
import { relativeTime } from '../lib/time'
import { ReactionBar } from './ReactionBar'

const ROTATIONS = [-1.5, -0.8, 0.6, 1.2, -0.4, 1.4]

function rotationFor(id: string): number {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0
  return ROTATIONS[Math.abs(h) % ROTATIONS.length]
}

function initialOf(name: string): string {
  return name.trim().charAt(0).toUpperCase() || '?'
}

const AVATAR_COLORS = [
  '#A881C2',
  '#3FA66F',
  '#D9A53F',
  '#5C8CD6',
  '#D26E91',
  '#8AAE5C',
]

function avatarColor(seed: string): string {
  let h = 0
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0
  return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length]
}

type Props = {
  sticker: Sticker
  reactions: Reaction[]
  fallbackColor: string
  canModerate: boolean
  canReact: boolean
  currentUserId: string | null
  onEdit?: () => void
  onDelete?: () => void
  onToggleReaction: (type: ReactionType) => void
}

export function StickerCard({
  sticker,
  reactions,
  fallbackColor,
  canModerate,
  canReact,
  currentUserId,
  onEdit,
  onDelete,
  onToggleReaction,
}: Props) {
  const color = sticker.color ?? fallbackColor
  const rotation = rotationFor(sticker.id)

  return (
    <div
      className="group shadow-sticker relative flex flex-col gap-3 rounded-md p-4 transition-transform"
      style={{ backgroundColor: color, transform: `rotate(${rotation}deg)` }}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-text-primary flex-1 text-base leading-snug font-semibold">
          {sticker.title}
        </p>
        {canModerate && (
          <div className="flex shrink-0 gap-1 opacity-0 transition-opacity group-hover:opacity-100">
            <button
              type="button"
              aria-label="Edit sticker"
              onClick={onEdit}
              className="text-text-primary rounded-md bg-white/60 px-2 py-1 text-xs hover:bg-white/90"
            >
              Edit
            </button>
            <button
              type="button"
              aria-label="Delete sticker"
              onClick={onDelete}
              className="text-text-primary hover:bg-danger rounded-md bg-white/60 px-2 py-1 text-xs hover:text-white"
            >
              Delete
            </button>
          </div>
        )}
      </div>

      {sticker.description && (
        <p className="text-text-secondary text-sm leading-relaxed">
          {sticker.description}
        </p>
      )}

      <div className="flex items-center gap-2 text-xs">
        <span
          className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-semibold text-white"
          style={{ backgroundColor: avatarColor(sticker.author_name) }}
        >
          {initialOf(sticker.author_name)}
        </span>
        <span className="text-text-primary font-medium">
          {sticker.author_name}
        </span>
        <span className="text-text-muted">·</span>
        <span className="text-text-muted">
          {relativeTime(sticker.created_at)}
        </span>
      </div>

      <ReactionBar
        reactions={reactions}
        currentUserId={currentUserId}
        canReact={canReact}
        onToggle={onToggleReaction}
      />
    </div>
  )
}
