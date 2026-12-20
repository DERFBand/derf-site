import {
  absoluteLocalizedUrl,
  catalogLang,
  dateLocale,
  localizedPath,
  LOCALE_ENDONYMS,
  SITE_LOCALES,
  stripLocalePrefix,
  unprefixedDefaultLocalePath,
} from '../lib/locale'

describe('site locales', () => {
  it('lists the four band languages as endonyms', () => {
    expect(SITE_LOCALES).toEqual(['de', 'en-GB', 'ru', 'fr'])
    expect(LOCALE_ENDONYMS).toEqual({
      de: 'Deutsch',
      'en-GB': 'English',
      ru: 'Русский',
      fr: 'Français',
    })
  })

  it('maps the British English locale onto catalog and date tags', () => {
    expect(catalogLang('en-GB')).toBe('en')
    expect(catalogLang('en')).toBe('en')
    expect(dateLocale('en-GB')).toBe('en-GB')
    expect(dateLocale('en')).toBe('en-GB')
    expect(dateLocale('de')).toBe('de')
  })

  it('builds hreflang paths for the default and prefixed locales', () => {
    expect(stripLocalePrefix('/ru/shows')).toBe('/shows')
    expect(localizedPath('/ru/shows', 'de')).toBe('/de/shows')
    expect(localizedPath('/shows', 'en-GB')).toBe('/shows')
    expect(localizedPath('/fr', 'ru')).toBe('/ru')
    expect(localizedPath('/shows?x=1', 'en-GB')).toBe('/shows')
    expect(localizedPath('/ru/shows?x=1', 'de')).toBe('/de/shows')
  })

  it('builds absolute alternate URLs on the public site origin', () => {
    expect(absoluteLocalizedUrl('/', 'de')).toBe('https://derfband.com/de')
    expect(absoluteLocalizedUrl('/', 'en-GB')).toBe('https://derfband.com/')
    expect(absoluteLocalizedUrl('/ru/shows', 'en-GB')).toBe('https://derfband.com/shows')
    expect(absoluteLocalizedUrl('/shows', 'ru')).toBe('https://derfband.com/ru/shows')
    expect(absoluteLocalizedUrl('/shows', 'en-GB')).toBe('https://derfband.com/shows')
    expect(absoluteLocalizedUrl('/en-GB/shows', 'en-GB')).toBe('https://derfband.com/shows')
    expect(absoluteLocalizedUrl('/de/music', 'de')).toBe('https://derfband.com/de/music')
    expect(absoluteLocalizedUrl('/shows?x=1', 'en-GB')).toBe('https://derfband.com/shows')
    expect(absoluteLocalizedUrl('/ru/music?from=nav', 'ru')).toBe('https://derfband.com/ru/music')
    expect(absoluteLocalizedUrl('/ru/music/hideout', 'de')).toBe('https://derfband.com/de/music/hideout')
    expect(absoluteLocalizedUrl('/ru/music/hideout', 'en-GB')).toBe('https://derfband.com/music/hideout')
    expect(absoluteLocalizedUrl('/music/vampir', 'ru')).toBe('https://derfband.com/ru/music/vampir')
  })

  it('strips an explicit default-locale prefix and leaves every other path alone', () => {
    expect(unprefixedDefaultLocalePath('/en-GB')).toBe('/')
    expect(unprefixedDefaultLocalePath('/en-GB/')).toBe('/')
    expect(unprefixedDefaultLocalePath('/en-GB/music')).toBe('/music')
    expect(unprefixedDefaultLocalePath('/en-gb/shows/12')).toBe('/shows/12')
    expect(unprefixedDefaultLocalePath('/')).toBeNull()
    expect(unprefixedDefaultLocalePath('/music')).toBeNull()
    expect(unprefixedDefaultLocalePath('/ru/music')).toBeNull()
    expect(unprefixedDefaultLocalePath('/en/music')).toBeNull()
  })
})

describe('locale dates', () => {
  it('formats a forum timestamp with the British locale when English is bare', async () => {
    const { formatLocaleDate } = await import('../lib/locale')
    const formatted = formatLocaleDate('2026-12-19T19:00:00Z', 'en', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      timeZone: 'UTC',
    })
    expect(formatted).toMatch(/19 December 2026/)
    expect(formatted).toMatch(/19:00/)
    expect(formatted).not.toMatch(/PM/)
  })
})
