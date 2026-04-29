import type { ReactNode } from 'react'

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-border-soft bg-surface-card flex items-center gap-3 border-b px-6 py-3">
        <div className="bg-sticker-product flex h-8 w-8 -rotate-3 items-center justify-center rounded-md">
          <span className="text-sm">💡</span>
        </div>
        <span className="text-text-primary text-sm font-semibold">
          Stickerboard
        </span>
      </header>
      <main className="flex-1">{children}</main>
    </div>
  )
}
