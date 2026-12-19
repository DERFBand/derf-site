import { formatReleaseDate } from '../lib/releaseDate'

describe('releaseDate', () => {
  it('formats a stored midnight release as a calendar date in English and Russian', () => {
    expect(formatReleaseDate('2025-08-15T00:00:00', 'en')).toBe('15 August 2025')
    expect(formatReleaseDate('2025-08-15T00:00:00', 'en-GB')).toBe('15 August 2025')
    expect(formatReleaseDate('2025-08-15T00:00:00', 'ru')).toBe('15 августа 2025 г.')
  })

  it('returns no date when the release date is missing', () => {
    expect(formatReleaseDate('', 'en')).toBe('')
    expect(formatReleaseDate(null, 'en')).toBe('')
  })
})
