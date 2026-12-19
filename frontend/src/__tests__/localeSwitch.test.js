import fs from 'fs'
import path from 'path'

import { SITE_LOCALES } from '../lib/locale'

const frontendRoot = path.join(__dirname, '../..')

function readFrontend(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8')
}

describe('locale switch chrome', () => {
  it('labels language links with endonyms instead of the other locale name', () => {
    const header = readFrontend('src/components/Header.js')
    const localeLinks = readFrontend('src/components/LocaleLinks.js')
    expect(header).toContain("import LocaleLinks from './LocaleLinks'")
    expect(header).toContain('<LocaleLinks />')
    expect(header).not.toMatch(/RUSSIAN|Английский|toUpperCase\(\)/)
    expect(localeLinks).toContain('LOCALE_ENDONYMS')
    expect(localeLinks).toContain("aria-label={t('locale.label')}")
    expect(localeLinks).not.toMatch(/RUSSIAN|Английский|toUpperCase\(\)/)
  })

  it('emits hreflang alternates for every public locale', () => {
    const app = readFrontend('src/pages/_app.js')
    for (const locale of SITE_LOCALES) {
      expect(app).toContain(`hrefLang={locale}`)
    }
    expect(app).toContain('hrefLang="x-default"')
    expect(app).toContain('localizedPath')
    expect(app).toContain('rel="canonical"')
    expect(app).toContain('absoluteLocalizedUrl')
  })

  it('serves a translated not-found page module', () => {
    const notFound = readFrontend('src/pages/404.js')
    expect(notFound).toContain("useTranslation('common')")
    expect(notFound).toContain("t('pages.notFound')")
    expect(notFound).toContain('serverSideTranslations')
  })
})