import { catalogRowLabel, newCatalogItemTemplate } from '../lib/catalogAdminApi'

describe('catalogAdminApi helpers', () => {
  it('builds create templates for each catalogue resource', () => {
    for (const resource of [
      'events',
      'songs',
      'releases',
      'press',
      'media',
      'site-links',
      'site-settings',
    ]) {
      const template = newCatalogItemTemplate(resource)
      expect(template).toEqual(expect.any(Object))
      expect(Object.keys(template).length).toBeGreaterThan(0)
    }
  })

  it('labels list rows with a stable fallback', () => {
    expect(catalogRowLabel('songs', { id: 1, slug: 'hideout', title: 'Hideout' })).toBe('Hideout')
    expect(catalogRowLabel('site-links', { id: 2, key: 'telegram', label: 'Telegram' })).toBe('telegram')
  })
})