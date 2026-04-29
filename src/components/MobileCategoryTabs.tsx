import type { Category } from '../lib/categories'
import type { Sticker } from '../lib/stickers'

type Props = {
  categories: Category[]
  stickers: Sticker[]
  activeId: string
  onSelect: (categoryId: string) => void
}

export function MobileCategoryTabs({
  categories,
  stickers,
  activeId,
  onSelect,
}: Props) {
  return (
    <div
      role="tablist"
      aria-label="Categories"
      className="-mx-6 flex gap-2 overflow-x-auto px-6 py-3"
    >
      {categories.map((c) => {
        const count = stickers.filter((s) => s.category_id === c.id).length
        const active = c.id === activeId
        return (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={`tabpanel-${c.id}`}
            onClick={() => onSelect(c.id)}
            className={`rounded-pill flex shrink-0 items-center gap-2 border px-3 py-1.5 text-sm transition-colors ${
              active
                ? 'text-text-primary border-transparent'
                : 'border-border-soft bg-surface-card text-text-secondary'
            }`}
            style={active ? { backgroundColor: c.color } : undefined}
          >
            <span
              className="block h-2 w-2 rounded-full"
              style={{ backgroundColor: c.color }}
            />
            <span className="font-medium">{c.name}</span>
            <span
              className={`text-[11px] ${
                active ? 'text-text-primary/70' : 'text-text-muted'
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
