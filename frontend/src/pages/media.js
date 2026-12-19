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
import { albumTitles, groupMediaByAlbum, sortMedia } from '../lib/mediaOrder'
import { buildPageTitle } from '../lib/pageTitle'

const PAGE_SIZE = 24

export default function Media() {
  const router = useRouter()
  const { t } = useTranslation('common')
  const { siteName } = useSiteSettings()
  const [items, setItems] = useState([])
  const [filter, setFilter] = useState('photo')
  const [album, setAlbum] = useState('all')
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const lang = catalogLang(router.locale || DEFAULT_LOCALE)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setFailed(false)
    fetchMediaList({ lang })
      .then((data) => {
        if (!cancelled) setItems(sortMedia(data))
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

  const filtered = useMemo(() => {
    const typed = filter === 'all' ? items : items.filter((item) => item.media_type === filter)
    if (album === 'all') return typed
    return typed.filter((item) => (item.title || item.alt_text || '') === album)
  }, [album, filter, items])

  const albums = useMemo(() => {
    const typed = filter === 'all' ? items : items.filter((item) => item.media_type === filter)
    return albumTitles(typed)
  }, [filter, items])

  const visible = filtered.slice(0, visibleCount)
  const groups = useMemo(() => groupMediaByAlbum(visible), [visible])

  const changeFilter = (value) => {
    setFilter(value)
    setAlbum('all')
    setVisibleCount(PAGE_SIZE)
  }

  const changeAlbum = (value) => {
    setAlbum(value)
    setVisibleCount(PAGE_SIZE)
  }

  return (
    <>
      <Head>
        <title>{buildPageTitle(t('sections.media'), siteName)}</title>
      </Head>

      <section className="mx-auto max-w-7xl px-4 py-12 md:px-6">
        <div className="text-xs text-zinc-500">{t('brand')}</div>
        <h1 className="mt-3 font-heading text-5xl text-white md:text-6xl">{t('sections.media')}</h1>

        <div className="mt-8 flex flex-wrap gap-2">
          {['photo', 'video', 'audio', 'all'].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => changeFilter(value)}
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

        {albums.length ? (
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => changeAlbum('all')}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                album === 'all'
                  ? 'bg-white/15 text-white'
                  : 'border border-white/10 bg-white/5 text-zinc-300 hover:border-white/20'
              }`}
            >
              {t('filters.allAlbums')}
            </button>
            {albums.map((title) => (
              <button
                key={title}
                type="button"
                onClick={() => changeAlbum(title)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  album === title
                    ? 'bg-white/15 text-white'
                    : 'border border-white/10 bg-white/5 text-zinc-300 hover:border-white/20'
                }`}
              >
                {title}
              </button>
            ))}
          </div>
        ) : null}

        <div className="mt-8 space-y-10">
          {groups.map((group) => (
            <section key={`${group.title || 'untitled'}-${group.items[0]?.id ?? 'empty'}`}>
              {group.title ? <h2 className="mb-4 text-2xl font-semibold text-white">{group.title}</h2> : null}
              <MediaGrid items={group.items} />
            </section>
          ))}
          <CatalogStatus
            loading={loading}
            failed={failed}
            empty={!filtered.length}
            loadingLabel={t('status.loading')}
            failedLabel={t('status.failed')}
            emptyLabel={t('empty.media')}
          />
          {visibleCount < filtered.length ? (
            <button
              type="button"
              onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
              className="rounded-full border border-white/10 bg-white/5 px-5 py-2 text-sm font-semibold text-zinc-100 hover:border-white/20"
            >
              {t('actions.loadMore')}
            </button>
          ) : null}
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
