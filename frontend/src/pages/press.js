import PageHead from '../components/PageHead'
import { useTranslation } from 'next-i18next'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'

import CatalogStatus from '../components/CatalogStatus'
import { useSiteSettings } from '../context/SiteSettingsContext'
import { fetchPressItems } from '../lib/contentApi'
import { buildCatalogStaticResult, loadPressItems } from '../lib/contentServer'
import { catalogLang, DEFAULT_LOCALE } from '../lib/locale'
import { buildPageTitle } from '../lib/pageTitle'
import { formatPressDate, pressKindLabel } from '../lib/pressKind'
import { useLocalizedCatalog } from '../lib/useLocalizedCatalog'

const EMPTY_ITEMS = []

export default function Press({
  initialItems = EMPTY_ITEMS,
  catalogLang: staticLang = null,
  catalogFailed = false,
}) {
  const { t, i18n } = useTranslation('common')
  const { siteName } = useSiteSettings()
  const { value: items, loading, failed } = useLocalizedCatalog({
    staticLang,
    initialValue: initialItems,
    fetchValue: fetchPressItems,
    initiallyFailed: catalogFailed,
  })
  const lang = catalogLang(i18n.language || DEFAULT_LOCALE)
  const locale = i18n.language || lang

  return (
    <>
      <PageHead
        title={buildPageTitle(t('sections.press'), siteName)}
        description={t('meta.pages.press')}
      />

      <section className="mx-auto max-w-7xl px-4 py-12 md:px-6">
        <div className="text-xs text-zinc-500">{t('brand')}</div>
        <h1 className="mt-3 font-heading text-5xl text-white md:text-6xl">{t('sections.press')}</h1>

        <div className="mt-8 grid gap-5 lg:grid-cols-2">
          {(items || []).map((item) => (
            <a key={item.id} href={item.url} target="_blank" rel="noreferrer" className="overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-xl transition hover:-translate-y-1 hover:border-red-500/30 hover:bg-white/[0.05]">
              {item.image_url ? (
                <img src={item.image_url} alt={item.title || ''} className="aspect-[16/10] w-full object-cover" />
              ) : null}
              <div className="p-6">
                <div className="text-xs text-zinc-500">{pressKindLabel(t, item.kind)}</div>
                <h2 className="mt-3 text-2xl font-semibold text-white">{item.title || item.url}</h2>
                <div className="mt-3 text-sm text-zinc-500">
                  {[item.source, formatPressDate(item.published_at, locale)].filter(Boolean).join(' · ')}
                </div>
                {item.description ? <p className="mt-3 text-sm leading-6 text-zinc-400">{item.description}</p> : null}
                <div className="mt-5 text-sm font-semibold text-zinc-200 underline decoration-white/20 underline-offset-4">{t('actions.openLink')}</div>
              </div>
            </a>
          ))}
          <CatalogStatus
            loading={loading}
            failed={failed}
            empty={!(items || []).length}
            loadingLabel={t('status.loading')}
            failedLabel={t('status.failed')}
            emptyLabel={t('empty.press')}
          />
        </div>
      </section>
    </>
  )
}

export async function getStaticProps({ locale }) {
  const pageLocale = locale || DEFAULT_LOCALE
  const lang = catalogLang(pageLocale)
  const translations = await serverSideTranslations(pageLocale, ['common'])
  try {
    const initialItems = await loadPressItems(lang)
    return buildCatalogStaticResult(translations, lang, { initialItems })
  } catch {
    return buildCatalogStaticResult(translations, lang, {
      initialItems: [],
      catalogFailed: true,
    }, true)
  }
}
