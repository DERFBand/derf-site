import { seedCatalogAvailable, seedMediaList, seedHomeContent } from '../lib/catalogSeed.server'

describe('catalogSeed.server', () => {
  it('reads bootstrap JSON from backend/catalog', () => {
    expect(seedCatalogAvailable()).toBe(true)
    const media = seedMediaList()
    expect(media.length).toBeGreaterThan(100)
    expect(media[0].id).toBeDefined()
    expect(media[0].uploaded_at).toBeDefined()
  })

  it('builds home content with upcoming events and featured media', () => {
    const home = seedHomeContent('ru')
    expect(home.upcoming_events).toBeDefined()
    expect(home.featured_media.length).toBeGreaterThan(0)
    expect(home.site_links).toBeDefined()
  })
})