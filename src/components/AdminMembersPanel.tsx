import { useEffect, useState } from 'react'
import { listMembers, removeMember, setMemberRole } from '../lib/members'
import type { Membership } from '../lib/boards'

export function AdminMembersPanel({
  boardId,
  currentUserId,
}: {
  boardId: string
  currentUserId: string
}) {
  const [members, setMembers] = useState<Membership[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    listMembers(boardId)
      .then((rows) => {
        if (!cancelled) {
          setMembers(rows)
          setLoading(false)
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Load failed')
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [boardId])

  async function refresh() {
    setMembers(await listMembers(boardId))
  }

  async function handleRoleChange(userId: string, role: 'admin' | 'user') {
    setError(null)
    try {
      await setMemberRole(boardId, userId, role)
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
    }
  }

  async function handleRemove(userId: string, name: string | null) {
    if (!confirm(`Remove ${name ?? 'this member'} from the board?`)) return
    setError(null)
    try {
      await removeMember(boardId, userId)
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
    }
  }

  if (loading) return <p className="text-text-secondary">Loading…</p>

  return (
    <div>
      <h2 className="text-text-primary mb-1 text-2xl font-bold">Members</h2>
      <p className="text-text-secondary mb-6 text-sm">
        Promote helpers to admin so they can manage categories, moderate
        stickers, and (later) export the board.
      </p>

      {error && (
        <p className="bg-danger/10 text-danger mb-4 rounded-md px-3 py-2 text-sm">
          {error}
        </p>
      )}

      <ul className="flex flex-col gap-2">
        {members.map((m) => {
          const isSelf = m.user_id === currentUserId
          const isAdmin = m.role === 'admin'
          return (
            <li
              key={m.user_id}
              className="bg-surface-muted flex items-center gap-3 rounded-md px-4 py-3"
            >
              <span
                className="flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold text-white"
                style={{ backgroundColor: avatarColor(m.user_id) }}
              >
                {(m.display_name ?? '?').charAt(0).toUpperCase() || '?'}
              </span>
              <div className="flex flex-1 flex-col">
                <span className="text-text-primary text-sm font-medium">
                  {m.display_name ?? (
                    <em className="text-text-muted">no name</em>
                  )}
                  {isSelf && (
                    <span className="text-text-muted ml-2 text-xs">(you)</span>
                  )}
                </span>
                <span className="text-text-muted text-xs">
                  joined {new Date(m.created_at).toLocaleDateString()}
                </span>
              </div>
              <span
                className={`rounded-pill px-2 py-1 text-[11px] font-semibold tracking-wider uppercase ${
                  isAdmin
                    ? 'bg-surface-inverse text-surface-page'
                    : 'bg-surface-card text-text-secondary'
                }`}
              >
                {m.role}
              </span>
              {!isSelf && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      handleRoleChange(m.user_id, isAdmin ? 'user' : 'admin')
                    }
                    className="text-text-secondary hover:bg-surface-card hover:text-text-primary rounded-md px-2 py-1 text-xs font-medium"
                  >
                    {isAdmin ? 'Demote' : 'Promote'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemove(m.user_id, m.display_name)}
                    className="text-text-secondary hover:bg-surface-card hover:text-danger rounded-md px-2 py-1 text-xs font-medium"
                  >
                    Remove
                  </button>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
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
