import { isHomePrerenderReady } from '../lib/homePrerenderReady'

describe('isHomePrerenderReady', () => {
  const loaded = {
    homeLoading: false,
    mediaLoading: false,
    songsLoading: false,
    homeFailed: false,
    home: { next_event: { id: 1, title: 'Gig' } },
  }

  it('waits while any catalogue request is in flight', () => {
    expect(isHomePrerenderReady({ ...loaded, homeLoading: true })).toBe(false)
    expect(isHomePrerenderReady({ ...loaded, mediaLoading: true })).toBe(false)
    expect(isHomePrerenderReady({ ...loaded, songsLoading: true })).toBe(false)
  })

  it('is ready once home payload is resolved', () => {
    expect(isHomePrerenderReady(loaded)).toBe(true)
  })

  it('is ready after home fetch failed so prerender does not hang', () => {
    expect(
      isHomePrerenderReady({
        ...loaded,
        homeFailed: true,
        home: null,
      }),
    ).toBe(true)
  })

  it('stays blocked when loading finished but home is still null', () => {
    expect(
      isHomePrerenderReady({
        ...loaded,
        home: null,
      }),
    ).toBe(false)
  })
})