import Head from 'next/head'
import { useRouter } from 'next/router'
import { useTranslation } from 'next-i18next'
import { useEffect, useState } from 'react'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'

import CatalogStatus from '../components/CatalogStatus'
import { useSiteSettings } from '../context/SiteSettingsContext'
import { fetchPressItems } from '../lib/contentApi'
import { catalogLang, DEFAULT_LOCALE } from '../lib/locale'
import { buildPageTitle } from '../lib/pageTitle'
import { formatPressDate, pressKindLabel } from '../lib/pressKind'

export default function Press() {
  const router = useRouter()
  const { t, i18n } = useTranslation('common')
  const { siteName } = useSiteSettings()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const lang = catalogLang(router.locale || DEFAULT_LOCALE)
  const locale = i18n.language || lang

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setFailed(false)
    fetchPressItems(lang)
      .then((data) => {
        if (!cancelled) setItems(data)
      })
      .catch(() => {
        if (!cancelled) {
          setItems([])
          setFailed(true)
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [lang])

  return (
    <>
      <Head>
        <title>{buildPageTitle(t('sections.press'), siteName)}</title>
        <meta name="description" content={t('meta.pages.press')} />
      </Head>

      <section className="mx-auto max-w-7xl px-4 py-12 md:px-6">
        <div className="text-xs text-zinc-500">{t('brand')}</div>
        <h1 className="mt-3 font-heading text-5xl text-white md:text-6xl">{t('sections.press')}</h1>

        <div className="mt-8 grid gap-5 lg:grid-cols-2">
          {items.map((item) => (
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
            empty={!items.length}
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
  return {
    props: {
      ...(await serverSideTranslations(locale || DEFAULT_LOCALE, ['common'])),
    },
  }
}
