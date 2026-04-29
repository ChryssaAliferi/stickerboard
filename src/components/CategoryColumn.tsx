import type { Category } from '../lib/categories'
import type { Sticker } from '../lib/stickers'
import type { Reaction, ReactionType } from '../lib/reactions'
import { StickerCard } from './StickerCard'

type Props = {
  category: Category
  stickers: Sticker[]
  reactionsByStickerId: Map<string, Reaction[]>
  currentUserId: string | null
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
  onAdd,
  onEdit,
  onDelete,
  onToggleReaction,
}: Props) {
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
        <button
          type="button"
          aria-label={`Add sticker to ${category.name}`}
          onClick={() => onAdd(category.id)}
          className="text-text-secondary hover:text-text-primary"
        >
          +
        </button>
      </header>
      <div className="flex flex-col gap-3">
        {stickers.length === 0 ? (
          <button
            type="button"
            onClick={() => onAdd(category.id)}
            className="border-border-soft text-text-muted hover:border-text-secondary hover:text-text-secondary rounded-md border border-dashed px-4 py-6 text-center text-xs"
          >
            + Add a sticker
          </button>
        ) : (
          stickers.map((sticker) => (
            <StickerCard
              key={sticker.id}
              sticker={sticker}
              reactions={reactionsByStickerId.get(sticker.id) ?? []}
              fallbackColor={category.color}
              isOwn={sticker.author_id === currentUserId}
              currentUserId={currentUserId}
              onEdit={() => onEdit(sticker)}
              onDelete={() => onDelete(sticker)}
              onToggleReaction={(type) => onToggleReaction(sticker.id, type)}
            />
          ))
        )}
      </div>
    </div>
  )
}
