import {
  BAND_SEARCH_NAME,
  BAND_VISIBLE_NAME,
  buildMusicEventJsonLd,
  buildMusicGroupJsonLd,
  buildMusicEventsGraph,
  sameAsFromSiteLinks,
} from '../lib/structuredData'
import { SITE_ORIGIN } from '../lib/siteUrl'

describe('structured data', () => {
  const profiles = [
    { url: 'https://vk.com/derfmusic' },
    { url: 'https://www.youtube.com/@D_E_R_F' },
    { url: 'https://vkvideo.ru/@derfmusic/all' },
    { url: 'https://band.link/UXd3W' },
  ]

  it('builds MusicGroup JSON-LD with DERF in the HTML payload', () => {
    const json = buildMusicGroupJsonLd({ sameAs: sameAsFromSiteLinks(profiles) })
    const serialized = JSON.stringify(json)

    expect(json['@type']).toBe('MusicGroup')
    expect(json.name).toBe(BAND_VISIBLE_NAME)
    expect(json.alternateName).toBe(BAND_SEARCH_NAME)
    expect(serialized).toContain('DERF')
    expect(json.url).toBe(SITE_ORIGIN)
    expect(json.location.address.addressLocality).toBe('Saint Petersburg')
    expect(json.genre).toEqual(expect.arrayContaining(['Heavy metal']))
    expect(json.sameAs).toEqual([
      'https://vk.com/derfmusic',
      'https://www.youtube.com/@D_E_R_F',
      'https://vkvideo.ru/@derfmusic/all',
      'https://band.link/UXd3W',
    ])
  })

  it('builds MusicEvent JSON-LD for a concert detail page', () => {
    const event = {
      id: 18,
      title: 'Fresh fest',
      venue: 'Fish Fabrique',
      city: 'Saint Petersburg',
      start_at: '2026-12-19T19:00:00',
      ticket_url: 'https://tickets.example/show',
      is_cancelled: false,
    }
    const json = buildMusicEventJsonLd(event)

    expect(json['@type']).toBe('MusicEvent')
    expect(json.name).toBe('Fresh fest')
    expect(json.startDate).toBe('2026-12-19T19:00:00')
    expect(json.url).toBe(`${SITE_ORIGIN}/shows/18`)
    expect(json.performer.name).toBe(BAND_VISIBLE_NAME)
    expect(json.performer.alternateName).toBe(BAND_SEARCH_NAME)
    expect(json.location.name).toBe('Fish Fabrique')
    expect(json.offers.url).toBe('https://tickets.example/show')
  })

  it('omits MusicEvent rows that lack a title or start time', () => {
    expect(buildMusicEventJsonLd({ id: 1, title: 'No date' })).toBeNull()
    expect(buildMusicEventsGraph([{ id: 2, start_at: '2026-01-01T12:00:00' }])).toBeNull()
  })

  it('bundles concert rows into one JSON-LD graph', () => {
    const graph = buildMusicEventsGraph([
      { id: 1, title: 'One', start_at: '2026-01-01T12:00:00', city: 'Saint Petersburg' },
      { id: 2, title: 'Two', start_at: '2026-02-01T12:00:00', city: 'Saint Petersburg' },
    ])

    expect(graph['@graph']).toHaveLength(2)
    expect(graph['@graph'][0].url).toBe(`${SITE_ORIGIN}/shows/1`)
    expect(graph['@graph'][1].url).toBe(`${SITE_ORIGIN}/shows/2`)
  })
})