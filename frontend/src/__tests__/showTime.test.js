import { formatShowDate, isUpcomingShow, parseShowStart } from '../lib/showTime'

describe('showTime', () => {
  it('reads a naive concert start as Saint Petersburg wall clock', () => {
    expect(parseShowStart('2026-12-19T19:00:00').toISOString()).toBe('2026-12-19T16:00:00.000Z')
  })

  it('treats a concert as past after its Moscow start even when UTC is earlier', () => {
    const now = new Date('2026-12-19T17:00:00.000Z')
    expect(isUpcomingShow('2026-12-19T19:00:00', now)).toBe(false)
    expect(isUpcomingShow('2026-12-19T21:00:00', now)).toBe(true)
  })

  it('returns no date when the start is missing or unreadable', () => {
    expect(parseShowStart('')).toBeNull()
    expect(parseShowStart('not-a-date')).toBeNull()
    expect(isUpcomingShow('')).toBe(false)
    expect(formatShowDate('', 'en-GB', { hour: '2-digit' })).toBe('')
  })

  it('keeps an offset that the API already included', () => {
    expect(parseShowStart('2026-12-19T19:00:00+03:00').toISOString()).toBe('2026-12-19T16:00:00.000Z')
  })

  it('formats the concert in Europe/Moscow', () => {
    expect(
      formatShowDate('2026-12-19T19:00:00', 'en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }),
    ).toBe('19:00')
  })

  it('uses British date order and a 24-hour clock for English', () => {
    const formatted = formatShowDate('2026-12-19T19:00:00', 'en-GB', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
    expect(formatted).toMatch(/19 December 2026/)
    expect(formatted).toMatch(/19:00/)
    expect(formatted).not.toMatch(/PM|December 19/)
  })
})
