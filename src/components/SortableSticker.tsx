import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { StickerCard } from './StickerCard'
import type { Sticker } from '../lib/stickers'
import type { Reaction, ReactionType } from '../lib/reactions'

type Props = {
  sticker: Sticker
  reactions: Reaction[]
  fallbackColor: string
  canModerate: boolean
  canDrag: boolean
  canReact: boolean
  currentUserId: string | null
  isBlurred?: boolean
  onEdit: () => void
  onDelete: () => void
  onToggleReaction: (type: ReactionType) => void
}

export function SortableSticker({ canDrag, ...rest }: Props) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: rest.sticker.id,
    disabled: !canDrag,
    data: { type: 'sticker', categoryId: rest.sticker.category_id },
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
    cursor: canDrag ? (isDragging ? 'grabbing' : 'grab') : 'default',
  }

  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners}>
      <StickerCard {...rest} />
    </div>
  )
}
