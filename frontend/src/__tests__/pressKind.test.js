import { formatPressDate, pressKindLabel } from '../lib/pressKind'

describe('pressKind', () => {
  const t = (key, options) => (key === 'press.kinds.interview' ? 'Interview' : options?.defaultValue || key)

  it('returns the translated kind and leaves an unknown kind unchanged', () => {
    expect(pressKindLabel(t, 'interview')).toBe('Interview')
    expect(pressKindLabel(t, 'review')).toBe('review')
    expect(pressKindLabel(t, '')).toBe('')
  })

  it('formats a publication date and skips an empty value', () => {
    expect(formatPressDate('2024-12-12T00:00:00', 'en')).toMatch(/12 December 2024/)
    expect(formatPressDate('2024-12-12T00:00:00', 'en-GB')).toMatch(/12 December 2024/)
    expect(formatPressDate('', 'en')).toBe('')
  })
})
