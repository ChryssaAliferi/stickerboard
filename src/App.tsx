import { supabase } from './lib/supabase'
import { useEffect, useState } from 'react'

const stickerColors = [
  { name: 'Product Ideas', className: 'bg-sticker-product' },
  { name: 'Improvements', className: 'bg-sticker-improvements' },
  { name: 'Customer Pain Points', className: 'bg-sticker-pain' },
  { name: 'Technical Debt', className: 'bg-sticker-debt' },
  { name: 'Questions', className: 'bg-sticker-questions' },
  { name: 'Risks', className: 'bg-sticker-risks' },
]

export default function App() {
  const initialStatus = supabase
    ? 'checking…'
    : 'not configured (set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local)'
  const [supabaseStatus, setSupabaseStatus] = useState<string>(initialStatus)

  useEffect(() => {
    if (!supabase) return
    supabase
      .from('boards')
      .select('id', { count: 'exact', head: true })
      .then(({ error }) => {
        if (error && error.message.includes('relation')) {
          setSupabaseStatus('connected (schema not yet applied)')
        } else if (error) {
          setSupabaseStatus(`error: ${error.message}`)
        } else {
          setSupabaseStatus('connected')
        }
      })
  }, [])

  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <div className="mb-10 flex items-center gap-3">
        <div className="bg-sticker-product shadow-sticker flex h-12 w-12 -rotate-3 items-center justify-center rounded-[var(--radius-md)]">
          <span className="text-xl">💡</span>
        </div>
        <div>
          <p className="text-text-muted text-xs font-semibold tracking-widest uppercase">
            Stickerboard
          </p>
          <h1 className="text-text-primary text-2xl font-bold">M0 ready</h1>
        </div>
      </div>

      <p className="text-text-secondary mb-8">
        Vite + React + TS + Tailwind v4 is wired up with the locked design
        tokens. Supabase: <code className="font-mono">{supabaseStatus}</code>.
      </p>

      <h2 className="text-text-primary mb-3 text-sm font-semibold">
        Category palette
      </h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {stickerColors.map((c) => (
          <li
            key={c.name}
            className={`${c.className} shadow-sticker rounded-[var(--radius-md)] p-4`}
          >
            <p className="text-text-primary text-sm font-semibold">{c.name}</p>
          </li>
        ))}
      </ul>
    </main>
  )
}
