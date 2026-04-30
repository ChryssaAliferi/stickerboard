import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import type { Category } from '../lib/categories'
import type { Sticker } from '../lib/stickers'
import type { Reaction, ReactionType } from '../lib/reactions'
import { SortableSticker } from './SortableSticker'

type Props = {
  category: Category
  stickers: Sticker[]
  reactionsByStickerId: Map<string, Reaction[]>
  currentUserId: string | null
  isAdmin: boolean
  isLocked: boolean
  isBlind: boolean
  onAdd: (categoryId: string) => void
  onEdit: (sticker: Sticker) => void
  onDelete: (sticker: Sticker) => void
  onToggleReaction: (stickerId: string, type: ReactionType) => void
}

export function CategoryColumn({
  category,
  stickers,
  reactionsByStickerId,
  currentUserId,
  isAdmin,
  isLocked,
  isBlind,
  onAdd,
  onEdit,
  onDelete,
  onToggleReaction,
}: Props) {
  const canWrite = isAdmin || !isLocked
  const { setNodeRef, isOver } = useDroppable({
    id: `column:${category.id}`,
    data: { type: 'column', categoryId: category.id },
  })

  const stickerIds = stickers.map((s) => s.id)
  return (
    <div className="flex w-full min-w-0 flex-col gap-3">
      <header className="flex items-center justify-between px-1 py-2">
        <div className="flex items-center gap-2">
          <span
            className="block h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: category.color }}
          />
          <h2 className="text-text-primary text-sm font-semibold">
            {category.name}
          </h2>
          <span className="text-text-muted text-xs">{stickers.length}</span>
        </div>
        {canWrite && (
          <button
            type="button"
            aria-label={`Add sticker to ${category.name}`}
            onClick={() => onAdd(category.id)}
            className="text-text-secondary hover:text-text-primary"
          >
            +
          </button>
        )}
      </header>
      <div
        ref={setNodeRef}
        className={`flex min-h-[80px] flex-col gap-3 rounded-md transition-colors ${
          isOver ? 'bg-surface-muted/60' : ''
        }`}
      >
        <SortableContext
          items={stickerIds}
          strategy={verticalListSortingStrategy}
        >
          {stickers.length === 0 ? (
            canWrite ? (
              <button
                type="button"
                onClick={() => onAdd(category.id)}
                className="border-border-soft text-text-muted hover:border-text-secondary hover:text-text-secondary rounded-md border border-dashed px-4 py-6 text-center text-xs"
              >
                + Add a sticker
              </button>
            ) : (
              <p className="text-text-muted px-2 text-center text-xs">Empty</p>
            )
          ) : (
            stickers.map((sticker) => {
              const isOwn = sticker.author_id === currentUserId
              const canModerate = isAdmin || (isOwn && !isLocked)
              const isBlurred = isBlind && !isOwn && !isAdmin
              return (
                <SortableSticker
                  key={sticker.id}
                  sticker={sticker}
                  reactions={reactionsByStickerId.get(sticker.id) ?? []}
                  fallbackColor={category.color}
                  canModerate={canModerate}
                  canDrag={canModerate && !isBlurred}
                  canReact={isAdmin || !isLocked}
                  currentUserId={currentUserId}
                  isBlurred={isBlurred}
                  onEdit={() => onEdit(sticker)}
                  onDelete={() => onDelete(sticker)}
                  onToggleReaction={(type) =>
                    onToggleReaction(sticker.id, type)
                  }
                />
              )
            })
          )}
        </SortableContext>
      </div>
    </div>
  )
}
