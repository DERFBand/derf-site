import { serverSideTranslations } from 'next-i18next/serverSideTranslations'

import { buildCatalogStaticResult } from './contentServer'
import { catalogLang, DEFAULT_LOCALE } from './locale'

/**
 * Build ISR page props: translations plus catalogue payload from the API at build/revalidate time.
 *
 * @param {string | undefined} locale Next.js locale
 * @param {(lang: string) => Promise<Record<string, unknown>>} loadPayload
 * @param {Record<string, unknown>} emptyPayload Used when the API is unreachable during build
 */
export async function buildCatalogPageProps(locale, loadPayload, emptyPayload) {
  const pageLocale = locale || DEFAULT_LOCALE
  const lang = catalogLang(pageLocale)
  const translations = await serverSideTranslations(pageLocale, ['common'])
  try {
    const payload = await loadPayload(lang)
    return buildCatalogStaticResult(translations, lang, payload)
  } catch {
    return buildCatalogStaticResult(
      translations,
      lang,
      { ...emptyPayload, catalogFailed: true },
      true,
    )
  }
}