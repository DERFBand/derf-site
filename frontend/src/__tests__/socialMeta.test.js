import { absoluteSiteUrl, openGraphLocale, socialImageUrl } from '../lib/socialMeta'
import { SITE_ORIGIN } from '../lib/siteOrigin'

describe('socialMeta helpers', () => {
  it('maps site locales to Open Graph locale tags', () => {
    expect(openGraphLocale('de')).toBe('de_DE')
    expect(openGraphLocale('en-GB')).toBe('en_GB')
    expect(openGraphLocale('ru')).toBe('ru_RU')
    expect(openGraphLocale('fr')).toBe('fr_FR')
    expect(openGraphLocale('unknown')).toBe('en_GB')
  })

  it('builds absolute site URLs with locale prefixes', () => {
    expect(absoluteSiteUrl('/music', 'en-GB', 'en-GB')).toBe(`${SITE_ORIGIN}/music`)
    expect(absoluteSiteUrl('/music', 'ru', 'en-GB')).toBe(`${SITE_ORIGIN}/ru/music`)
    expect(absoluteSiteUrl('/ru/music', 'en-GB', 'en-GB')).toBe(`${SITE_ORIGIN}/music`)
  })

  it('builds absolute image URLs on the public origin', () => {
    expect(socialImageUrl('/assets/bg-hero.jpg')).toBe(`${SITE_ORIGIN}/assets/bg-hero.jpg`)
    expect(socialImageUrl('https://cdn.example.com/cover.jpg')).toBe('https://cdn.example.com/cover.jpg')
    expect(socialImageUrl()).toBe(`${SITE_ORIGIN}/assets/bg-hero.jpg`)
  })
})