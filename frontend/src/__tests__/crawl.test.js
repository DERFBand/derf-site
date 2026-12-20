jest.mock('../lib/contentApi', () => ({
  fetchEvents: jest.fn(),
  fetchSongs: jest.fn(),
}))

jest.mock('../lib/forumApi', () => ({
  fetchThreads: jest.fn(),
}))

import { fetchEvents, fetchSongs } from '../lib/contentApi'
import { fetchThreads } from '../lib/forumApi'
import { buildRobotsTxt, buildSitemapXml } from '../lib/crawl'
import { getServerSideProps as getRobotsProps } from '../pages/robots.txt'
import { getServerSideProps as getSitemapProps } from '../pages/sitemap.xml'

const SITE_ORIGIN = 'https://derfband.com'

function createResponse() {
  return {
    headers: {},
    body: '',
    ended: false,
    setHeader(name, value) {
      this.headers[name] = value
    },
    write(chunk) {
      this.body += chunk
    },
    end() {
      this.ended = true
    },
  }
}

describe('crawl files', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('serves a robots file that points crawlers at the sitemap', () => {
    const robots = buildRobotsTxt()
    expect(robots).toContain('User-agent: *')
    expect(robots).toContain('Allow: /')
    expect(robots).toContain(`Sitemap: ${SITE_ORIGIN}/sitemap.xml`)
  })

  it('lists each public page in the four locales and omits private pages', () => {
    const sitemap = buildSitemapXml({ events: [{ id: 12 }] })
    const prefixes = ['', '/de', '/ru', '/fr']
    const paths = ['/', '/music', '/shows', '/shows/12', '/media', '/press']
    const publicLocs = prefixes.flatMap((prefix) =>
      paths.map((path) => `${SITE_ORIGIN}${path === '/' ? prefix || '/' : `${prefix}${path}`}`),
    )
    publicLocs.forEach((loc) => {
      expect(sitemap).toContain(`<loc>${loc}</loc>`)
    })
    expect(sitemap.match(/<loc>/g)).toHaveLength(publicLocs.length)
    expect(sitemap).not.toContain('/login')
    expect(sitemap).not.toContain('/admin')
    expect(sitemap).not.toContain('/stats')
    expect(sitemap).not.toContain('/forum')
    expect(sitemap).not.toContain('/chat')
    expect(sitemap).not.toContain('/en-GB/')
  })

  it('lists each published song slug under music', () => {
    const sitemap = buildSitemapXml({ songs: [{ slug: 'vampir' }, { slug: 'bad slug' }] })
    expect(sitemap).toContain(`<loc>${SITE_ORIGIN}/music/vampir</loc>`)
    expect(sitemap).toContain(`<loc>${SITE_ORIGIN}/de/music/vampir</loc>`)
    expect(sitemap).not.toContain('/music/bad')
  })

  it('keeps the static public pages when a catalog row has no usable id', () => {
    const sitemap = buildSitemapXml({
      events: [{ id: null }, { title: 'No id' }, { id: 'backstage' }],
    })
    expect(sitemap).toContain(`<loc>${SITE_ORIGIN}/shows</loc>`)
    expect(sitemap).toContain(`<loc>${SITE_ORIGIN}/press</loc>`)
    expect(sitemap).not.toContain('/shows/null')
    expect(sitemap).not.toContain('/shows/backstage')
    expect(sitemap).not.toContain('/forum')
  })

  it('writes robots.txt as plain text', async () => {
    const res = createResponse()
    await getRobotsProps({ res })
    expect(res.headers['Content-Type']).toBe('text/plain; charset=utf-8')
    expect(res.body).toBe(buildRobotsTxt())
    expect(res.ended).toBe(true)
  })

  it('writes sitemap.xml from the live concert and song lists', async () => {
    fetchEvents.mockResolvedValueOnce([{ id: 7 }])
    fetchThreads.mockResolvedValueOnce([{ id: 3 }])
    fetchSongs.mockResolvedValueOnce([{ slug: 'schmerz' }])
    const res = createResponse()
    await getSitemapProps({ res })
    expect(fetchEvents).toHaveBeenCalledWith()
    expect(fetchSongs).toHaveBeenCalledWith()
    expect(fetchThreads).not.toHaveBeenCalled()
    expect(res.headers['Content-Type']).toBe('application/xml; charset=utf-8')
    expect(res.body).toContain(`<loc>${SITE_ORIGIN}/shows/7</loc>`)
    expect(res.body).toContain(`<loc>${SITE_ORIGIN}/music/schmerz</loc>`)
    expect(res.body).not.toContain('/forum')
    expect(res.body).not.toContain('/chat')
    expect(res.ended).toBe(true)
  })

  it('still lists the static public pages when the catalog requests fail', async () => {
    fetchEvents.mockRejectedValueOnce(new Error('events down'))
    fetchSongs.mockRejectedValueOnce(new Error('songs down'))
    const res = createResponse()
    await getSitemapProps({ res })
    expect(res.body).toContain(`<loc>${SITE_ORIGIN}/shows</loc>`)
    expect(res.body).toContain(`<loc>${SITE_ORIGIN}/press</loc>`)
    expect(res.body).not.toContain('/shows/7')
    expect(res.body).not.toContain('/forum')
    expect(res.body).not.toContain('/chat')
    expect(res.ended).toBe(true)
  })
})
