import {
  catalogLang,
  dateLocale,
  localizedPath,
  LOCALE_ENDONYMS,
  SITE_LOCALES,
  stripLocalePrefix,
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
  })
})
