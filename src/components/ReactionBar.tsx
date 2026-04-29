import {
  REACTION_TYPES,
  type Reaction,
  type ReactionType,
} from '../lib/reactions'

const EMOJI: Record<ReactionType, string> = {
  like: '👍',
  love: '❤️',
  impact: '🚀',
  clarify: '❓',
}

const LABEL: Record<ReactionType, string> = {
  like: 'Like',
  love: 'Love',
  impact: 'High impact',
  clarify: 'Needs clarification',
}

type Props = {
  reactions: Reaction[]
  currentUserId: string | null
  canReact: boolean
  onToggle: (type: ReactionType) => void
}

export function ReactionBar({
  reactions,
  currentUserId,
  canReact,
  onToggle,
}: Props) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {REACTION_TYPES.map((type) => {
        const matching = reactions.filter((r) => r.type === type)
        const count = matching.length
        const isMine =
          currentUserId !== null &&
          matching.some((r) => r.user_id === currentUserId)
        return (
          <button
            type="button"
            key={type}
            aria-label={LABEL[type]}
            title={LABEL[type]}
            onClick={() => onToggle(type)}
            disabled={!currentUserId || !canReact}
            className={`rounded-pill flex items-center gap-1 px-2 py-1 text-xs transition-colors ${
              isMine
                ? 'ring-text-primary/15 bg-white/90 ring-1'
                : count > 0
                  ? 'bg-white/60'
                  : 'bg-white/30 hover:bg-white/60'
            } disabled:cursor-not-allowed disabled:opacity-60`}
          >
            <span>{EMOJI[type]}</span>
            <span
              className={`font-semibold ${
                count > 0 ? 'text-text-primary' : 'text-text-muted'
              }`}
            >
              {count}
            </span>
          </button>
        )
      })}
    </div>
  )
}
