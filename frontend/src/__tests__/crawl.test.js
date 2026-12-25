jest.mock('../lib/contentApi', () => ({
  fetchEvents: jest.fn(),
  fetchSongs: jest.fn(),
}))

import fs from 'fs'
import path from 'path'

import { buildRobotsTxt, buildSitemapXml } from '../lib/crawl'

const SITE_ORIGIN = 'https://derfband.com'
const PUBLIC_DIR = path.resolve(__dirname, '../../public')

describe('crawl files', () => {
  it('builds robots.txt that points crawlers at the sitemap', () => {
    expect(buildRobotsTxt()).toBe(
      ['User-agent: *', 'Allow: /', `Sitemap: ${SITE_ORIGIN}/sitemap.xml`, ''].join('\n'),
    )
  })

  it('ships static robots.txt and sitemap.xml from prebuild', () => {
    expect(fs.readFileSync(path.join(PUBLIC_DIR, 'robots.txt'), 'utf8')).toContain('Sitemap:')
    expect(fs.readFileSync(path.join(PUBLIC_DIR, 'sitemap.xml'), 'utf8')).toContain('<urlset')
  })

  it('lists localized song and show URLs in the sitemap builder', () => {
    const xml = buildSitemapXml({
      events: [{ id: 9 }],
      songs: [{ slug: 'vampir' }],
    })
    expect(xml).toContain(`${SITE_ORIGIN}/music/vampir`)
    expect(xml).toContain(`${SITE_ORIGIN}/ru/music/vampir`)
    expect(xml).toContain(`${SITE_ORIGIN}/shows/9`)
  })
})