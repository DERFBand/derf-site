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
    expect(app).toContain('rel="canonical"')
    expect(app).toContain('absoluteLocalizedUrl')
  })

  it('keeps a single canonical owner and direct Head children for social tags', () => {
    const socialMeta = readFrontend('src/components/SocialMeta.js')
    const pageHead = readFrontend('src/components/PageHead.js')
    expect(socialMeta).not.toContain('rel="canonical"')
    expect(socialMeta).toContain("from 'next/head'")
    expect(socialMeta).toMatch(/<Head>[\s\S]*<meta name="description"/)
    expect(pageHead).toContain('<SocialMeta')
    expect(pageHead).toMatch(/<\/Head>\s*<SocialMeta/)
    expect(pageHead).not.toMatch(/<Head>[\s\S]*<SocialMeta[\s\S]*<\/Head>/)
  })

  it('serves a translated not-found page module', () => {
    const notFound = readFrontend('src/pages/404.js')
    expect(notFound).toContain("useTranslation('common')")
    expect(notFound).toContain("t('pages.notFound')")
    expect(notFound).toContain('translationsOnlyStaticProps')
  })
})