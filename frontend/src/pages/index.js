import Link from 'next/link'
import { useTranslation } from 'next-i18next'
import { useEffect, useRef, useState } from 'react'
import CatalogStatus from '../components/CatalogStatus'
import Hero from '../components/Hero'
import JsonLd from '../components/JsonLd'
import PageHead from '../components/PageHead'
import PressPicture from '../components/PressPicture'
import SiteEmbed from '../components/SiteEmbed'
import SongList from '../components/SongList'
import { embedSrc } from '../lib/embedUrl'
import { categoryLabel } from '../lib/catalog'
import { PUBLIC_EMAIL } from '../lib/contact'
import { fetchHomeContent, fetchMediaList, fetchSiteLinks, fetchSongs } from '../lib/contentApi'
import { HERO_PHOTO_URL } from '../lib/heroPhoto'
import { catalogLang, dateLocale, DEFAULT_LOCALE } from '../lib/locale'
import { useLocalizedCatalog } from '../lib/useLocalizedCatalog'
import { galleryHref, galleryImageSrc, galleryPageHref } from '../lib/mediaUrl'
import { isHomePrerenderReady } from '../lib/homePrerenderReady'
import { usePrerenderReady } from '../lib/usePrerenderReady'
import { buildMusicGroupJsonLd, sameAsFromSiteLinks } from '../lib/structuredData'
import { formatPressDate, pressKindLabel } from '../lib/pressKind'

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
  initialHome = null,
  initialFeaturedMedia = EMPTY_MEDIA,
  initialSongs = EMPTY_SONGS,
  initialSiteLinks = [],
  catalogLang: staticCatalogLang = null,
  catalogFailed = false,
}) {
  const [siteLinks, setSiteLinks] = useState(initialSiteLinks)
  const { t, i18n } = useTranslation('common')
  const { value: home, loading: homeLoading, failed: homeFailed } = useLocalizedCatalog({
    staticLang: staticCatalogLang,
    initialValue: initialHome,
    fetchValue: fetchHomeContent,
    initiallyFailed: catalogFailed,
    cacheKey: 'home',
  })
  const { value: featuredMedia, loading: mediaLoading, failed: mediaFailed } = useLocalizedCatalog({
    staticLang: staticCatalogLang,
    initialValue: initialFeaturedMedia,
    fetchValue: fetchFeaturedMedia,
    initiallyFailed: catalogFailed,
    cacheKey: 'home-featured-media',
  })
  const { value: songs, loading: songsLoading } = useLocalizedCatalog({
    staticLang: staticCatalogLang,
    initialValue: initialSongs,
    fetchValue: fetchSongs,
    initiallyFailed: catalogFailed,
    cacheKey: 'songs',
  })
  const [featuredMediaId, setFeaturedMediaId] = useState(null)
  const musicSectionRef = useRef(null)
  const lang = catalogLang(i18n.language || DEFAULT_LOCALE)

  useEffect(() => {
    if (staticCatalogLang === lang && initialSiteLinks.length) return undefined
    fetchSiteLinks(lang)
      .then((links) => setSiteLinks(links || []))
      .catch(() => setSiteLinks([]))
    return undefined
  }, [lang, staticCatalogLang, initialSiteLinks.length])

  usePrerenderReady(
    isHomePrerenderReady({
      homeLoading,
      mediaLoading,
      songsLoading,
      homeFailed,
      home,
    }),
  )

  const latestRelease = home?.latest_release || null
  const nextShow = home?.next_event || null
  const upcomingHeroEvents = (home?.upcoming_events || []).slice(0, 2)
  const heroBackground = HERO_PHOTO_URL

  const locale = i18n.language || lang
  const musicGroupJsonLd = buildMusicGroupJsonLd({
    sameAs: sameAsFromSiteLinks(siteLinks),
  })

  function startListenOnSite() {
    musicSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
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
        latestRelease={latestRelease}
        nextEvent={nextShow}
        upcomingEvents={upcomingHeroEvents}
        siteLinks={siteLinks}
        backgroundImage={heroBackground}
        onListen={startListenOnSite}
        nextEventLoading={homeLoading}
      />

      <section className="mx-auto max-w-7xl px-4 py-12 md:px-6 md:py-16">
        <article className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 backdrop-blur-xl md:p-8">
          <div className="text-xs text-zinc-500">{t('sections.featuredMedia')}</div>
          <div className="mt-3 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {(featuredMedia || []).slice(0, 3).map((item) => {
              const title = item.title || item.alt_text || item.caption || t('fallback.media')
              const canEmbed = (item.media_type === 'video' || item.media_type === 'audio') && embedSrc(item.url)
              const isPlaying = featuredMediaId === item.id
              if (canEmbed && isPlaying) {
                return (
                  <div key={item.id} className="space-y-3 rounded-2xl border border-white/8 bg-black/20 p-3 md:col-span-2 lg:col-span-3">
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
          </div>
          <CatalogStatus
            loading={mediaLoading}
            failed={mediaFailed}
            empty={!(featuredMedia || []).length}
            loadingLabel={t('status.loading')}
            failedLabel={t('status.failed')}
            emptyLabel={t('empty.media')}
          />
        </article>
      </section>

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

          <div ref={musicSectionRef} className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 backdrop-blur-xl">
            <h2 className="text-2xl font-semibold text-white">{t('sections.music')}</h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-400">{t('home.musicLead')}</p>
            <h3 className="mt-6 text-sm font-semibold text-white">{t('sections.songs')}</h3>
            <SongList initialSongs={songs || EMPTY_SONGS} catalogLang={staticCatalogLang} />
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
  const { buildCatalogPageProps } = require('../lib/catalogStaticProps.server')
  const {
    loadFeaturedMedia,
    loadHomeContent,
    loadSiteLinks,
    loadSongs,
  } = require('../lib/contentServer')
  return buildCatalogPageProps(
    locale,
    async (lang) => {
      const [initialHome, initialFeaturedMedia, initialSongs, initialSiteLinks] = await Promise.all([
        loadHomeContent(lang),
        loadFeaturedMedia(lang),
        loadSongs(lang),
        loadSiteLinks(lang),
      ])
      return { initialHome, initialFeaturedMedia, initialSongs, initialSiteLinks }
    },
    {
      initialHome: null,
      initialFeaturedMedia: EMPTY_MEDIA,
      initialSongs: EMPTY_SONGS,
      initialSiteLinks: [],
    },
  )
}
