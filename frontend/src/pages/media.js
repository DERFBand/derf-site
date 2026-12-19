import Head from 'next/head'
import { useRouter } from 'next/router'
import { useTranslation } from 'next-i18next'
import { useEffect, useMemo, useState } from 'react'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'

import CatalogStatus from '../components/CatalogStatus'
import MediaGrid from '../components/MediaGrid'
import { useSiteSettings } from '../context/SiteSettingsContext'
import { fetchMediaList } from '../lib/contentApi'
import { catalogLang, DEFAULT_LOCALE } from '../lib/locale'
import { buildPageTitle } from '../lib/pageTitle'

export default function Media() {
  const router = useRouter()
  const { t } = useTranslation('common')
  const { siteName } = useSiteSettings()
  const [items, setItems] = useState([])
  const [filter, setFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const lang = catalogLang(router.locale || DEFAULT_LOCALE)

  useEffect(() => {
    if (!router.isReady) return
    let cancelled = false
    setLoading(true)
    setFailed(false)
    fetchMediaList({ lang })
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
  }, [lang, router.isReady])

  const filtered = useMemo(() => {
    if (filter === 'all') return items
    return items.filter((item) => item.media_type === filter)
  }, [filter, items])

  return (
    <>
      <Head>
        <title>{buildPageTitle(t('sections.media'), siteName)}</title>
      </Head>

      <section className="mx-auto max-w-7xl px-4 py-12 md:px-6">
        <div className="text-xs text-zinc-500">{t('brand')}</div>
        <h1 className="mt-3 font-heading text-5xl text-white md:text-6xl">{t('sections.media')}</h1>

        <div className="mt-8 flex flex-wrap gap-2">
          {['all', 'photo', 'video', 'audio'].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                filter === value
                  ? 'bg-gradient-to-r from-red-600 to-rose-700 text-white'
                  : 'border border-white/10 bg-white/5 text-zinc-200 hover:border-white/20 hover:bg-white/10'
              }`}
            >
              {value === 'all' ? t('filters.all') : value === 'photo' ? t('filters.photos') : value === 'video' ? t('filters.videos') : t('filters.audio')}
            </button>
          ))}
        </div>

        <div className="mt-8">
          <MediaGrid items={filtered} />
          <CatalogStatus
            loading={loading}
            failed={failed}
            empty={!filtered.length}
            loadingLabel={t('status.loading')}
            failedLabel={t('status.failed')}
            emptyLabel={t('empty.media')}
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
