import Head from 'next/head'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useTranslation } from 'next-i18next'
import { useEffect, useState } from 'react'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'

import CatalogStatus from '../components/CatalogStatus'
import Hero from '../components/Hero'
import SiteEmbed from '../components/SiteEmbed'
import SongList from '../components/SongList'
import { embedSrc } from '../lib/embedUrl'
import { useSiteSettings } from '../context/SiteSettingsContext'
import { categoryLabel } from '../lib/catalog'
import { PUBLIC_EMAIL } from '../lib/contact'
import { fetchHomeContent, fetchMediaList } from '../lib/contentApi'
import { HERO_PHOTO_URL } from '../lib/heroPhoto'
import { catalogLang, dateLocale, DEFAULT_LOCALE } from '../lib/locale'
import { galleryHref, galleryImageSrc, galleryPageHref } from '../lib/mediaUrl'
import { buildPageTitle } from '../lib/pageTitle'
import { formatReleaseDate } from '../lib/releaseDate'
import { formatShowDate } from '../lib/showTime'
import { formatPressDate, pressKindLabel } from '../lib/pressKind'

function formatDate(value, locale) {
  if (!value) return ''
  return formatShowDate(value, dateLocale(locale), {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function Home() {
  const router = useRouter()
  const { t, i18n } = useTranslation('common')
  const { siteName } = useSiteSettings()
  const [home, setHome] = useState(null)
  const [featuredMedia, setFeaturedMedia] = useState([])
  const [homeLoading, setHomeLoading] = useState(true)
  const [mediaLoading, setMediaLoading] = useState(true)
  const [homeFailed, setHomeFailed] = useState(false)
  const [mediaFailed, setMediaFailed] = useState(false)
  const [featuredMediaId, setFeaturedMediaId] = useState(null)

  const lang = catalogLang(router.locale || DEFAULT_LOCALE)

  useEffect(() => {
    let cancelled = false
    setHomeLoading(true)
    setMediaLoading(true)
    setHomeFailed(false)
    setMediaFailed(false)

    fetchHomeContent(lang)
      .then((homeData) => {
        if (cancelled) return
        setHome(homeData)
      })
      .catch(() => {
        if (cancelled) return
        setHome(null)
        setHomeFailed(true)
      })
      .finally(() => {
        if (!cancelled) setHomeLoading(false)
      })

    fetchMediaList({ featured_only: true, lang })
      .then((mediaData) => {
        if (cancelled) return
        setFeaturedMedia(mediaData)
      })
      .catch(() => {
        if (cancelled) return
        setFeaturedMedia([])
        setMediaFailed(true)
      })
      .finally(() => {
        if (!cancelled) setMediaLoading(false)
      })

    return () => { cancelled = true }
  }, [lang])

  const latestRelease = home?.latest_release || null
  const nextShow = home?.next_event || null
  const heroBackground = HERO_PHOTO_URL

  const locale = i18n.language || lang

  return (
    <>
      <Head>
        <title>{buildPageTitle(t('brand'), siteName)}</title>
      </Head>

      <Hero latestRelease={latestRelease} backgroundImage={heroBackground} />

      <section className="mx-auto max-w-7xl px-4 py-16 md:px-6">
        <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 backdrop-blur-xl md:p-8">
          <div className="text-xs uppercase tracking-[0.24em] text-zinc-500">{t('sections.about')}</div>
          <h2 className="mt-3 font-heading text-4xl text-white md:text-5xl">{t('about.title')}</h2>
          <p className="mt-4 max-w-3xl text-sm leading-7 text-zinc-300 sm:text-base">{t('about.body')}</p>
          <h3 className="mt-8 text-lg font-semibold text-white">{t('about.lineupTitle')}</h3>
          <ul className="mt-3 space-y-2 text-sm leading-6 text-zinc-300">
            <li>{t('about.alexey')}</li>
            <li>{t('about.stanislav')}</li>
            <li>{t('about.andrey')}</li>
          </ul>
          <h3 className="mt-8 text-lg font-semibold text-white">{t('about.contactTitle')}</h3>
          <p className="mt-3 text-sm leading-6 text-zinc-300">{t('about.contactPerson')}</p>
          <p className="mt-2 text-sm leading-6 text-zinc-300">
            <a href={`mailto:${PUBLIC_EMAIL}`} className="text-zinc-100 underline decoration-white/20 underline-offset-4">
              {PUBLIC_EMAIL}
            </a>
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 md:px-6">
        <div className="grid gap-5 lg:grid-cols-3">
          <article className="overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-xl">
            {latestRelease?.cover_url ? (
              <div className="aspect-[16/10] bg-gradient-to-br from-zinc-900 via-zinc-950 to-black">
                <img src={latestRelease.cover_url} alt={latestRelease.title || t('sections.latestRelease')} className="h-full w-full object-cover" />
              </div>
            ) : null}
            <div className="p-6">
              <div className="text-xs text-zinc-500">{t('sections.latestRelease')}</div>
              <h2 className="mt-3 text-2xl font-semibold text-white">
                {homeFailed ? t('status.failed') : homeLoading ? t('status.loading') : latestRelease?.title || t('empty.releases')}
              </h2>
              {latestRelease?.release_date ? <p className="mt-3 text-sm text-zinc-500">{formatReleaseDate(latestRelease.release_date, locale)}</p> : null}
              {embedSrc(latestRelease?.playback_url) ? (
                <div className="mt-5">
                  <SiteEmbed url={latestRelease.playback_url} title={latestRelease.title || t('sections.latestRelease')} />
                </div>
              ) : null}
              {latestRelease?.external_url ? (
                <a href={latestRelease.external_url} target="_blank" rel="noreferrer" className="mt-5 inline-flex rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-zinc-100 hover:border-white/20">
                  {t('actions.openRelease')}
                </a>
              ) : null}
              {latestRelease?.description ? <p className="mt-4 text-xs leading-5 text-zinc-500">{latestRelease.description}</p> : null}
            </div>
          </article>

          <article className="overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-xl">
            {nextShow?.image_url ? (
              <div className="aspect-[16/10] bg-gradient-to-br from-zinc-900 via-zinc-950 to-black">
                <img
                  src={nextShow.image_url}
                  alt={nextShow.title || t('sections.nextShow')}
                  className="h-full w-full object-cover"
                />
              </div>
            ) : null}
            <div className="p-6">
              <div className="text-xs text-zinc-500">{t('sections.nextShow')}</div>
              {nextShow?.id ? (
                <Link href={`/shows/${nextShow.id}`} className="mt-3 block">
                  <h2 className="text-2xl font-semibold text-white">{nextShow.title}</h2>
                  <div className="mt-3 space-y-2 text-sm text-zinc-400">
                    <p>{[nextShow.venue, nextShow.city].filter(Boolean).join(' · ')}</p>
                    <p>{formatDate(nextShow.start_at, locale)}</p>
                  </div>
                </Link>
              ) : (
                <>
                  <h2 className="mt-3 text-2xl font-semibold text-white">
                    {homeFailed ? t('status.failed') : homeLoading ? t('status.loading') : nextShow?.title || t('empty.events')}
                  </h2>
                  {nextShow ? (
                    <div className="mt-3 space-y-2 text-sm text-zinc-400">
                      <p>{[nextShow.venue, nextShow.city].filter(Boolean).join(' · ')}</p>
                      <p>{formatDate(nextShow.start_at, locale)}</p>
                    </div>
                  ) : null}
                </>
              )}
              <div className="mt-5 flex flex-wrap gap-3">
                {nextShow?.ticket_url ? (
                  <a href={nextShow.ticket_url} target="_blank" rel="noreferrer" className="inline-flex rounded-full bg-gradient-to-r from-red-600 to-rose-700 px-4 py-2 text-sm font-semibold text-white">
                    {t('actions.tickets')}
                  </a>
                ) : null}
                <Link href="/shows" className="inline-flex rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-zinc-100">
                  {t('sections.shows')}
                </Link>
              </div>
            </div>
          </article>

          <article className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 backdrop-blur-xl">
            <div className="text-xs text-zinc-500">{t('sections.featuredMedia')}</div>
            <div className="mt-3 space-y-4">
              {featuredMedia.slice(0, 3).map((item) => {
                const title = item.title || item.alt_text || item.caption || t('fallback.media')
                const canEmbed = (item.media_type === 'video' || item.media_type === 'audio') && embedSrc(item.url)
                const isPlaying = featuredMediaId === item.id
                if (canEmbed && isPlaying) {
                  return (
                    <div key={item.id} className="space-y-3 rounded-2xl border border-white/8 bg-black/20 p-3">
                      <SiteEmbed url={item.url} title={title} />
                      <button
                        type="button"
                        onClick={() => setFeaturedMediaId(null)}
                        className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-zinc-200"
                      >
                        {t('actions.closePlayer')}
                      </button>
                    </div>
                  )
                }
                if (canEmbed) {
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setFeaturedMediaId(item.id)}
                      className="group flex w-full items-center gap-4 rounded-2xl border border-white/8 bg-black/20 p-3 text-left transition hover:border-white/15 hover:bg-white/[0.04]"
                    >
                      <img src={galleryImageSrc(item) || undefined} alt={title} className="h-20 w-20 rounded-xl object-cover" />
                      <div>
                        <div className="text-xs text-zinc-500">{categoryLabel(t, item.media_type)}</div>
                        <div className="mt-1 text-sm font-semibold text-white">{title}</div>
                      </div>
                    </button>
                  )
                }
                const href = item.media_type === 'photo' ? galleryPageHref(item) : galleryHref(item)
                const cardClassName = 'group flex items-center gap-4 rounded-2xl border border-white/8 bg-black/20 p-3 transition hover:border-white/15 hover:bg-white/[0.04]'
                const body = (
                  <>
                    <img src={galleryImageSrc(item) || undefined} alt={title} className="h-20 w-20 rounded-xl object-cover" />
                    <div>
                      <div className="text-xs text-zinc-500">{categoryLabel(t, item.media_type)}</div>
                      <div className="mt-1 text-sm font-semibold text-white">{title}</div>
                    </div>
                  </>
                )
                return item.media_type === 'photo' ? (
                  <Link key={item.id} href={href} className={cardClassName}>
                    {body}
                  </Link>
                ) : (
                  <a key={item.id} href={href} target="_blank" rel="noreferrer" className={cardClassName}>
                    {body}
                  </a>
                )
              })}
              <CatalogStatus
                loading={mediaLoading}
                failed={mediaFailed}
                empty={!featuredMedia.length}
                loadingLabel={t('status.loading')}
                failedLabel={t('status.failed')}
                emptyLabel={t('empty.media')}
              />
            </div>
          </article>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-16 md:px-6">
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 backdrop-blur-xl">
            <div className="flex items-end justify-between gap-4">
              <h2 className="text-2xl font-semibold text-white">{t('sections.pressHighlights')}</h2>
              <Link href="/press" className="text-sm font-semibold text-zinc-300 underline decoration-white/20 underline-offset-4 hover:text-white">
                {t('sections.press')}
              </Link>
            </div>
            <div className="mt-5 space-y-3">
              {(home?.press_items || []).slice(0, 4).map((item) => (
                <a key={item.id} href={item.url} target="_blank" rel="noreferrer" className="flex gap-4 rounded-2xl border border-white/8 bg-black/20 p-4 transition hover:border-red-500/25 hover:bg-white/[0.04]">
                  {item.image_url ? (
                    <img src={item.image_url} alt={item.title || ''} className="h-20 w-20 shrink-0 rounded-xl object-cover" />
                  ) : null}
                  <div>
                    <div className="text-sm font-semibold text-white">{item.title || item.url}</div>
                    <div className="mt-1 text-xs text-zinc-500">
                      {[pressKindLabel(t, item.kind), item.source, formatPressDate(item.published_at, locale)].filter(Boolean).join(' · ')}
                    </div>
                    {item.description ? <p className="mt-2 text-sm leading-6 text-zinc-400">{item.description}</p> : null}
                  </div>
                </a>
              ))}
              <CatalogStatus
                loading={homeLoading}
                failed={homeFailed}
                empty={!home?.press_items?.length}
                loadingLabel={t('status.loading')}
                failedLabel={t('status.failed')}
                emptyLabel={t('empty.press')}
              />
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 backdrop-blur-xl">
            <h2 className="text-2xl font-semibold text-white">{t('sections.music')}</h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-400">{t('hero.body')}</p>
            <h3 className="mt-6 text-sm font-semibold text-white">{t('sections.songs')}</h3>
            <SongList />
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/music" className="rounded-full bg-gradient-to-r from-red-600 to-rose-700 px-4 py-2 text-sm font-semibold text-white">
                {t('sections.music')}
              </Link>
              <Link href="/forum" className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-zinc-100">
                {t('sections.forum')}
              </Link>
              <Link href="/chat" className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-zinc-100">
                {t('sections.chat')}
              </Link>
            </div>
          </div>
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
