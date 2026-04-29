import { describe, expect, it } from 'vitest'
import { relativeTime } from './time'

const NOW = new Date('2026-04-29T12:00:00.000Z')

describe('relativeTime', () => {
  it('shows "just now" for events under 5 seconds', () => {
    const t = new Date(NOW.getTime() - 2_000).toISOString()
    expect(relativeTime(t, NOW)).toBe('just now')
  })

  it('shows seconds when 5–59 seconds old', () => {
    const t = new Date(NOW.getTime() - 30_000).toISOString()
    expect(relativeTime(t, NOW)).toBe('30s ago')
  })

  it('shows minutes when 1–59 minutes old', () => {
    const t = new Date(NOW.getTime() - 5 * 60_000).toISOString()
    expect(relativeTime(t, NOW)).toBe('5m ago')
  })

  it('shows hours when 1–23 hours old', () => {
    const t = new Date(NOW.getTime() - 3 * 3_600_000).toISOString()
    expect(relativeTime(t, NOW)).toBe('3h ago')
  })

  it('shows days when 1–6 days old', () => {
    const t = new Date(NOW.getTime() - 2 * 86_400_000).toISOString()
    expect(relativeTime(t, NOW)).toBe('2d ago')
  })

  it('falls back to a locale date for events 7+ days old', () => {
    const t = new Date(NOW.getTime() - 14 * 86_400_000).toISOString()
    const out = relativeTime(t, NOW)
    expect(out).not.toMatch(/ago$/)
    expect(out).not.toBe('just now')
  })
})
