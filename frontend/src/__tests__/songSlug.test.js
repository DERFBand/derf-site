import { isSongSlug, songHref } from '../lib/songSlug'

describe('song slugs', () => {
  it('builds the public song path from a published slug', () => {
    expect(isSongSlug('schmerz')).toBe(true)
    expect(songHref('schmerz')).toBe('/music/schmerz')
  })

  it('refuses a path when the slug is missing or not published', () => {
    expect(songHref('')).toBeNull()
    expect(songHref('Not A Slug')).toBeNull()
    expect(songHref(undefined)).toBeNull()
  })
})
