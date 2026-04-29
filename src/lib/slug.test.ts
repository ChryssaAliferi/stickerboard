import { describe, expect, it } from 'vitest'
import { slugify } from './slug'

describe('slugify', () => {
  it('lowercases and hyphenates', () => {
    expect(slugify('Q2 Product Retro')).toMatch(
      /^q2-product-retro-[a-z0-9]{5}$/,
    )
  })

  it('strips non-ASCII-alphanumerics', () => {
    expect(slugify('Καλό σχέδιο! 🚀')).toMatch(/^[a-z0-9]{5}$/)
  })

  it('collapses runs of separators', () => {
    expect(slugify('A — B / C   D')).toMatch(/^a-b-c-d-[a-z0-9]{5}$/)
  })

  it('trims leading and trailing hyphens', () => {
    expect(slugify('---hello---')).toMatch(/^hello-[a-z0-9]{5}$/)
  })

  it('caps the base segment at 40 characters', () => {
    const long = 'a'.repeat(60)
    const slug = slugify(long)
    const base = slug.split('-')[0]
    expect(base.length).toBe(40)
  })

  it('still returns a non-empty slug for empty input', () => {
    expect(slugify('')).toMatch(/^[a-z0-9]+$/)
  })

  it('appends a unique suffix on every call', () => {
    const a = slugify('same')
    const b = slugify('same')
    expect(a).not.toBe(b)
  })
})
