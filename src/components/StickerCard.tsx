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

function PencilIcon() {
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
      <path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" />
      <path d="m15 5 4 4" />
    </svg>
  )
}

function TrashIcon() {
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
      <path d="M3 6h18" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
      <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <line x1="10" x2="10" y1="11" y2="17" />
      <line x1="14" x2="14" y1="11" y2="17" />
    </svg>
  )
}

type Props = {
  sticker: Sticker
  reactions: Reaction[]
  fallbackColor: string
  canModerate: boolean
  canReact: boolean
  currentUserId: string | null
  isBlurred?: boolean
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
  isBlurred,
  onEdit,
  onDelete,
  onToggleReaction,
}: Props) {
  const color = sticker.color ?? fallbackColor
  const rotation = rotationFor(sticker.id)

  if (isBlurred) {
    return (
      <div
        className="shadow-sticker relative flex flex-col gap-3 rounded-md p-4 transition-transform"
        style={{ backgroundColor: color, transform: `rotate(${rotation}deg)` }}
      >
        <span className="sr-only">
          Hidden sticker — content is hidden until the host reveals it.
        </span>
        <div
          aria-hidden="true"
          className="bg-text-primary/15 h-5 w-3/4 rounded-md"
        />
        <div aria-hidden="true" className="flex flex-col gap-1.5">
          <div className="bg-text-secondary/15 h-3 w-full rounded" />
          <div className="bg-text-secondary/15 h-3 w-2/3 rounded" />
        </div>
        <div aria-hidden="true" className="flex items-center gap-2">
          <div className="bg-text-muted/30 h-5 w-5 rounded-full" />
          <div className="bg-text-muted/20 h-3 w-20 rounded" />
        </div>
        <div aria-hidden="true" className="flex gap-1.5">
          <div className="rounded-pill h-7 w-12 bg-white/30" />
          <div className="rounded-pill h-7 w-12 bg-white/30" />
          <div className="rounded-pill h-7 w-12 bg-white/30" />
          <div className="rounded-pill h-7 w-12 bg-white/30" />
        </div>
      </div>
    )
  }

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
          <div className="flex shrink-0 gap-1.5">
            <button
              type="button"
              aria-label="Edit sticker"
              onClick={onEdit}
              className="text-text-secondary/70 hover:text-text-primary p-1"
            >
              <PencilIcon />
            </button>
            <button
              type="button"
              aria-label="Delete sticker"
              onClick={onDelete}
              className="text-text-secondary/70 hover:text-danger p-1"
            >
              <TrashIcon />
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

      {sticker.edited_by_admin && (
        <p className="text-text-muted text-[11px] italic">edited by admin</p>
      )}

      <ReactionBar
        reactions={reactions}
        currentUserId={currentUserId}
        canReact={canReact}
        onToggle={onToggleReaction}
      />
    </div>
  )
}
