import { useState } from 'react'
import { generateBoardCsv } from '../lib/export'
import { downloadFile } from '../lib/download'

export function AdminExportPanel({
  boardId,
  boardSlug,
}: {
  boardId: string
  boardSlug: string
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lastSummary, setLastSummary] = useState<{
    stickers: number
    reactions: number
    when: Date
  } | null>(null)

  async function handleDownload() {
    setBusy(true)
    setError(null)
    try {
      const { csv, totals } = await generateBoardCsv(boardId)
      const date = new Date().toISOString().slice(0, 10)
      downloadFile(csv, `${boardSlug}-${date}.csv`)
      setLastSummary({ ...totals, when: new Date() })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <h2 className="text-text-primary mb-1 text-2xl font-bold">Export</h2>
      <p className="text-text-secondary mb-6 text-sm">
        Download a CSV with every sticker, its category, author, timestamps, and
        reaction counts. The file opens cleanly in Excel and Google Sheets.
      </p>

      <div className="bg-surface-inverse text-surface-page rounded-lg p-6">
        <p className="text-2xl font-bold">📥 Board CSV</p>
        <p className="text-text-muted mt-2 text-sm">
          Columns: sticker_id, title, description, category, author, created_at,
          updated_at, like_count, love_count, impact_count, clarify_count.
        </p>
        <button
          type="button"
          onClick={handleDownload}
          disabled={busy}
          className="rounded-pill bg-sticker-product text-text-primary mt-4 px-5 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? 'Preparing…' : 'Download CSV'}
        </button>
      </div>

      {error && (
        <p className="bg-danger/10 text-danger mt-4 rounded-md px-3 py-2 text-sm">
          {error}
        </p>
      )}

      {lastSummary && (
        <p className="text-text-secondary mt-4 text-sm">
          Exported {lastSummary.stickers} sticker
          {lastSummary.stickers === 1 ? '' : 's'} · {lastSummary.reactions}{' '}
          reaction{lastSummary.reactions === 1 ? '' : 's'} at{' '}
          {lastSummary.when.toLocaleTimeString()}.
        </p>
      )}
    </div>
  )
}
