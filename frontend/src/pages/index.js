import Link from 'next/link'
import { useTranslation } from 'next-i18next'
import { useRef, useState } from 'react'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'

import CatalogStatus from '../components/CatalogStatus'
import Hero from '../components/Hero'
import ShowImage from '../components/ShowImage'
import JsonLd from '../components/JsonLd'
import PageHead from '../components/PageHead'
import PressPicture from '../components/PressPicture'
import ReleaseCover from '../components/ReleaseCover'
import SiteEmbed from '../components/SiteEmbed'
import SongList from '../components/SongList'
import { canPlayOnSite, embedSrc } from '../lib/embedUrl'
import { categoryLabel } from '../lib/catalog'
import { PUBLIC_EMAIL } from '../lib/contact'
import { fetchHomeContent, fetchMediaList } from '../lib/contentApi'
import {
  buildCatalogStaticResult,
  loadHomeContent,
  loadMediaList as loadMediaListServer,
  loadSongs,
} from '../lib/contentServer'
import { HERO_PHOTO_URL } from '../lib/heroPhoto'
import { catalogLang, dateLocale, DEFAULT_LOCALE } from '../lib/locale'
import { useLocalizedCatalog } from '../lib/useLocalizedCatalog'
import { galleryHref, galleryImageSrc, galleryPageHref } from '../lib/mediaUrl'
import { formatReleaseDate } from '../lib/releaseDate'
import { fetchSiteLinksOnServer } from '../lib/serverFetch'
import { buildMusicGroupJsonLd, sameAsFromSiteLinks } from '../lib/structuredData'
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

function FeaturedMediaThumb({ item, title }) {
  return (
    <img
      src={galleryImageSrc(item) || undefined}
      alt={title}
      className="h-20 w-auto max-w-full shrink-0 rounded-xl object-contain"
    />
  )
}

const EMPTY_MEDIA = []
const EMPTY_SONGS = []

async function fetchFeaturedMedia(lang) {
  return fetchMediaList({ featured_only: true, lang })
}

export default function Home({
  siteLinks = [],
  initialHome = null,
  initialFeaturedMedia = EMPTY_MEDIA,
  initialSongs = EMPTY_SONGS,
  catalogLang: staticLang = null,
  catalogFailed = false,
}) {
  const { t, i18n } = useTranslation('common')
  const { value: home, loading: homeLoading, failed: homeFailed } = useLocalizedCatalog({
    staticLang,
    initialValue: initialHome,
    fetchValue: fetchHomeContent,
    initiallyFailed: catalogFailed,
  })
  const { value: featuredMedia, loading: mediaLoading, failed: mediaFailed } = useLocalizedCatalog({
    staticLang,
    initialValue: initialFeaturedMedia,
    fetchValue: fetchFeaturedMedia,
    initiallyFailed: catalogFailed,
  })
  const [featuredMediaId, setFeaturedMediaId] = useState(null)
  const latestReleaseShellRef = useRef(null)
  const latestReleasePlayerRef = useRef(null)

  const lang = catalogLang(i18n.language || DEFAULT_LOCALE)

  const latestRelease = home?.latest_release || null
  const nextShow = home?.next_event || null
  const alsoUpcoming = (home?.upcoming_events || []).slice(1, 3)
  const heroBackground = HERO_PHOTO_URL

  const locale = i18n.language || lang
  const musicGroupJsonLd = buildMusicGroupJsonLd({
    sameAs: sameAsFromSiteLinks(siteLinks),
  })

  function startLatestReleasePlayback() {
    latestReleaseShellRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    latestReleasePlayerRef.current?.play()
  }

  return (
    <>
      <PageHead
        title={t('meta.homeTitle')}
        description={t('meta.pages.home')}
        image={heroBackground}
      />
      <JsonLd data={musicGroupJsonLd} />

      <Hero
        nextEvent={nextShow}
        backgroundImage={heroBackground}
        onListen={canPlayOnSite(latestRelease?.playback_url) ? startLatestReleasePlayback : undefined}
      />

      <section className="mx-auto max-w-7xl px-4 py-16 md:px-6">
        <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 backdrop-blur-xl md:p-8">
          <div className="text-xs text-zinc-500">{t('sections.about')}</div>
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
          <p className="mt-1 text-sm leading-6 text-zinc-400">{t('about.contactRole')}</p>
          <p className="mt-2 text-sm leading-6 text-zinc-300">
            <a href={`mailto:${PUBLIC_EMAIL}`} className="text-zinc-100 underline decoration-white/20 underline-offset-4">
              {PUBLIC_EMAIL}
            </a>
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 md:px-6">
        <div className="grid gap-5 lg:grid-cols-3">
          <article ref={latestReleaseShellRef} className="overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-xl">
            {latestRelease?.cover_url ? (
              <ReleaseCover src={latestRelease.cover_url} alt={latestRelease.title || t('sections.latestRelease')} />
            ) : null}
            <div className="p-6">
              <div className="text-xs text-zinc-500">{t('sections.latestRelease')}</div>
              <h2 className="mt-3 text-2xl font-semibold text-white">
                {homeFailed ? t('status.failed') : homeLoading ? t('status.loading') : latestRelease ? latestRelease.title : t('empty.releases')}
              </h2>
              {latestRelease?.release_date ? <p className="mt-3 text-sm text-zinc-500">{formatReleaseDate(latestRelease.release_date, locale)}</p> : null}
              {canPlayOnSite(latestRelease?.playback_url) ? (
                <div className="mt-5">
                  <SiteEmbed
                    ref={latestReleasePlayerRef}
                    url={latestRelease.playback_url}
                    title={latestRelease.title || t('sections.latestRelease')}
                  />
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
              <ShowImage
                src={nextShow.image_url}
                alt={nextShow.title || t('sections.nextShow')}
                layout="square"
              />
            ) : null}
            <div className="p-6">
              {nextShow?.id ? null : (
                <>
                  <div className="text-xs text-zinc-500">{t('sections.nextShow')}</div>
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
                {nextShow?.source_url ? (
                  <a href={nextShow.source_url} target="_blank" rel="noreferrer" className="inline-flex rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-zinc-100">
                    {t('actions.source')}
                  </a>
                ) : null}
                <Link href={nextShow?.id ? `/shows/${nextShow.id}` : '/shows'} className="inline-flex rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-zinc-100">
                  {nextShow?.id ? t('actions.showDetails') : t('sections.shows')}
                </Link>
              </div>
              {alsoUpcoming.length ? (
                <div className="mt-6 border-t border-white/10 pt-5">
                  <div className="text-xs text-zinc-500">{t('sections.alsoUpcoming')}</div>
                  <ul className="mt-3 space-y-3">
                    {alsoUpcoming.map((event) => (
                      <li key={event.id}>
                        <Link href={`/shows/${event.id}`} className="group block rounded-2xl border border-white/8 bg-black/20 p-3 transition hover:border-red-500/25 hover:bg-white/[0.04]">
                          <div className="text-sm font-semibold text-white group-hover:text-red-200">{event.title}</div>
                          <div className="mt-1 text-xs text-zinc-400">{formatDate(event.start_at, locale)}</div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          </article>

          <article className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 backdrop-blur-xl">
            <div className="text-xs text-zinc-500">{t('sections.featuredMedia')}</div>
            <div className="mt-3 space-y-4">
              {(featuredMedia || []).slice(0, 3).map((item) => {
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
                      <FeaturedMediaThumb item={item} title={title} />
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
                    <FeaturedMediaThumb item={item} title={title} />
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
                empty={!(featuredMedia || []).length}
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
                  <PressPicture imageUrl={item.image_url} title={item.title} layout="thumbnail" />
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
            <SongList initialSongs={initialSongs} catalogLang={staticLang} />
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
  const pageLocale = locale || DEFAULT_LOCALE
  const lang = catalogLang(pageLocale)
  const translations = await serverSideTranslations(pageLocale, ['common'])
  try {
    const [initialHome, initialFeaturedMedia, initialSongs, siteLinks] = await Promise.all([
      loadHomeContent(lang),
      loadMediaListServer({ featured_only: true, lang }),
      loadSongs(lang),
      fetchSiteLinksOnServer(),
    ])
    return buildCatalogStaticResult(translations, lang, {
      initialHome,
      initialFeaturedMedia,
      initialSongs,
      siteLinks,
    })
  } catch {
    return buildCatalogStaticResult(translations, lang, {
      initialHome: null,
      initialFeaturedMedia: [],
      initialSongs: [],
      siteLinks: [],
      catalogFailed: true,
    }, true)
  }
}
