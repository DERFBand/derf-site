import { formatShowDate, isUpcomingShow, offersShowTickets, parseShowStart } from '../lib/showTime'

describe('showTime', () => {
  it('reads a naive concert start as Saint Petersburg wall clock', () => {
    expect(parseShowStart('2026-12-19T19:00:00').toISOString()).toBe('2026-12-19T16:00:00.000Z')
  })

  it('treats a concert as past after its Moscow start even when UTC is earlier', () => {
    const now = new Date('2026-12-19T17:00:00.000Z')
    expect(isUpcomingShow('2026-12-19T19:00:00', now)).toBe(false)
    expect(isUpcomingShow('2026-12-19T21:00:00', now)).toBe(true)
  })

  it('offers tickets only while the concert is still upcoming', () => {
    const now = new Date('2026-12-19T17:00:00.000Z')
    expect(offersShowTickets({ start_at: '2026-12-19T21:00:00', ticket_url: 'https://vk.cc/d0pF1t' }, now)).toBe(true)
    expect(offersShowTickets({ start_at: '2026-12-19T19:00:00', ticket_url: 'https://vk.cc/d0pF1t' }, now)).toBe(false)
    expect(offersShowTickets({ start_at: '2026-12-19T21:00:00' }, now)).toBe(false)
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

  it('writes the concert date in the requested language', () => {
    const options = {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }
    expect(formatShowDate('2024-02-01T19:00:00', 'en-GB', options)).toBe('1 February 2024 at 19:00')
    expect(formatShowDate('2024-02-01T19:00:00', 'ru', options)).toBe('1 февраля 2024 г. в 19:00')
  })
})
