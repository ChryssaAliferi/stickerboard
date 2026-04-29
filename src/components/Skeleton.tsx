export function StickerSkeleton() {
  return (
    <div className="bg-surface-muted shadow-sticker flex animate-pulse flex-col gap-3 rounded-md p-4">
      <div className="bg-border-soft h-4 w-2/3 rounded" />
      <div className="bg-border-soft h-3 w-full rounded" />
      <div className="bg-border-soft h-3 w-4/5 rounded" />
      <div className="mt-1 flex items-center gap-2">
        <div className="bg-border-soft h-5 w-5 rounded-full" />
        <div className="bg-border-soft h-3 w-16 rounded" />
      </div>
    </div>
  )
}

export function BoardSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1440px] px-6 py-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex flex-col gap-3">
            <div className="flex items-center gap-2 px-1 py-2">
              <span className="bg-border-soft h-2.5 w-2.5 rounded-full" />
              <div className="bg-border-soft h-4 w-24 rounded" />
            </div>
            <StickerSkeleton />
            {i < 3 && <StickerSkeleton />}
          </div>
        ))}
      </div>
    </div>
  )
}
