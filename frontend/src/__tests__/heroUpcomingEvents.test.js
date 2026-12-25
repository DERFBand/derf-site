import { HERO_UPCOMING_LIMIT, heroUpcomingEvents } from '../components/Hero'

describe('heroUpcomingEvents', () => {
  it('returns the first N upcoming events from the API list', () => {
    const events = [
      { id: 1, title: 'A' },
      { id: 2, title: 'B' },
      { id: 3, title: 'C' },
    ]
    expect(heroUpcomingEvents(events, null)).toHaveLength(HERO_UPCOMING_LIMIT)
    expect(heroUpcomingEvents(events, null).map((e) => e.id)).toEqual([1, 2])
  })

  it('falls back to next_event when the list is empty', () => {
    expect(heroUpcomingEvents([], { id: 9, title: 'Solo' })).toEqual([{ id: 9, title: 'Solo' }])
  })
})