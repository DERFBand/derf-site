import Link from 'next/link'
import { useTranslation } from 'next-i18next'

import PlatformMark from './PlatformMark'
import EmptyUpcomingShows from './EmptyUpcomingShows'
import { HERO_CARD_PHOTO_URL, HERO_PHOTO_URL } from '../lib/heroPhoto'
import { dateLocale } from '../lib/locale'
import { formatReleaseDate } from '../lib/releaseDate'
import { formatShowDate } from '../lib/showTime'

function formatEventDate(value, locale) {
  return formatShowDate(value, dateLocale(locale), {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** Nearest upcoming gigs in the hero (not the full shows list). */
export const HERO_UPCOMING_LIMIT = 2

export function heroUpcomingEvents(upcomingEvents, nextEvent, limit = HERO_UPCOMING_LIMIT) {
  const fromApi = (upcomingEvents || []).filter((event) => event?.id)
  if (fromApi.length) return fromApi.slice(0, limit)
  if (nextEvent?.id) return [nextEvent]
  return []
}

function HeroShowCard({ event, locale, t, eyebrowKey }) {
  const showPlace = [event?.venue, event?.city].filter(Boolean).join(' · ')
  const showDate = event?.start_at ? formatEventDate(event.start_at, locale) : ''
  const showHref = event?.id ? `/shows/${event.id}` : null
  if (!showHref) return null

  return (
    <article
      className="overflow-hidden rounded-3xl border border-white/10 bg-black/45 backdrop-blur-xl"
      data-prerender-upcoming="true"
    >
      <div className="flex flex-col sm:flex-row">
        {event?.image_url ? (
          <Link href={showHref} className="shrink-0 sm:w-44 md:w-52">
            <img
              src={event.image_url}
              alt={event.title || t('sections.nextShow')}
              className="h-48 w-full object-cover sm:h-full sm:min-h-[12rem]"
            />
          </Link>
        ) : null}
        <div className="min-w-0 flex-1 p-5">
          <div className="text-xs text-zinc-500">{t(eyebrowKey)}</div>
          <Link href={showHref} className="mt-3 block">
            <h2 className="text-2xl font-semibold text-white">{event.title}</h2>
          </Link>
          {showPlace || showDate || event?.description ? (
            <div className="mt-3 space-y-1 text-sm leading-6 text-zinc-400">
              {showPlace ? <p>{showPlace}</p> : null}
              {showDate ? <p>{showDate}</p> : null}
              {event?.description ? <p className="line-clamp-3">{event.description}</p> : null}
            </div>
          ) : null}
          <div className="mt-4 flex flex-wrap gap-3">
            {event?.ticket_url ? (
              <a
                href={event.ticket_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex rounded-full bg-gradient-to-r from-red-600 to-rose-700 px-4 py-2 text-sm font-semibold text-white"
              >
                {t('actions.tickets')}
              </a>
            ) : null}
            {event?.source_url ? (
              <a
                href={event.source_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-zinc-100"
              >
                {t('actions.source')}
              </a>
            ) : null}
            <Link
              href={showHref}
              className="inline-flex rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-zinc-100"
            >
              {t('actions.showDetails')}
            </Link>
          </div>
        </div>
      </div>
    </article>
  )
}

function HeroNextShowLoading({ t }) {
  return (
    <article className="rounded-3xl border border-white/10 bg-black/45 p-5 backdrop-blur-xl">
      <div className="text-xs text-zinc-500">{t('sections.nextShow')}</div>
      <p className="mt-3 text-sm text-zinc-500">{t('status.loading')}</p>
    </article>
  )
}

function HeroMediaCard({ cardUrl, t }) {
  return (
    <Link
      href="/media"
      aria-label={t('actions.allMedia')}
      className="block rounded-[2rem] border border-white/10 bg-black/45 p-5 shadow-2xl shadow-black/50 backdrop-blur-xl transition hover:border-white/20 hover:bg-black/55"
    >
      <div className="aspect-[3/2] overflow-hidden rounded-[1.5rem] border border-white/10 bg-gradient-to-b from-white/10 to-white/0">
        <img src={cardUrl} alt={t('hero.photoAlt')} className="h-full w-full object-cover" />
      </div>
      <div className="mt-4 flex items-center justify-between text-sm text-zinc-300">
        <span>{t('sections.media')}</span>
        <span>{t('actions.allMedia')}</span>
      </div>
    </Link>
  )
}

export default function Hero({
  latestRelease,
  nextEvent,
  upcomingEvents = [],
  siteLinks = [],
  backgroundImage = HERO_PHOTO_URL,
  cardImage = HERO_CARD_PHOTO_URL,
  onListen,
  nextEventLoading = false,
}) {
  const { t, i18n } = useTranslation('common')
  const locale = i18n.language || 'en-GB'
  const releaseTitle = latestRelease?.title || latestRelease?.slug || null
  const releaseDate = latestRelease?.release_date
    ? formatReleaseDate(latestRelease.release_date, locale)
    : ''
  const streamingUrl = latestRelease?.external_url || null
  const heroEvents = heroUpcomingEvents(upcomingEvents, nextEvent)
  const photoUrl = backgroundImage || HERO_PHOTO_URL
  const cardUrl = cardImage || HERO_CARD_PHOTO_URL
  const listenClass =
    'rounded-full bg-gradient-to-r from-red-600 to-rose-700 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-red-950/30 transition hover:-translate-y-0.5'

  return (
    <section
      className="relative isolate overflow-hidden border-b border-white/8 bg-[length:100%_auto] bg-top bg-no-repeat md:bg-cover md:bg-center"
      style={{
        backgroundImage: `url(${photoUrl})`,
      }}
      aria-label={t('hero.eyebrow')}
    >
      <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-black/65 to-black" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(185,28,28,0.22),transparent_38%),radial-gradient(circle_at_top_right,rgba(245,158,11,0.12),transparent_26%)]" />
      <div className="relative mx-auto flex min-h-[calc(100vh-var(--header-height))] max-w-7xl flex-col gap-8 px-4 py-16 md:px-6 md:py-24">
        <div className="max-w-3xl space-y-4">
          <div className="inline-flex rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-zinc-300 backdrop-blur">
            {t('hero.eyebrow')}
          </div>
          <h1 className="font-heading text-6xl leading-none tracking-[0.18em] text-white drop-shadow-[0_14px_40px_rgba(0,0,0,0.65)] sm:text-7xl lg:text-8xl">
            {t('brand')}
          </h1>
          <p className="max-w-2xl text-base leading-7 text-zinc-300 sm:text-lg">{t('hero.body')}</p>
        </div>

        <div
          className="grid grid-cols-1 items-start gap-10 md:grid-cols-[1.2fr_0.8fr]"
          data-hero-catalog-row="true"
        >
          <div className="grid grid-cols-1 gap-4">
            {releaseTitle ? (
              <article className="rounded-3xl border border-white/10 bg-black/45 p-5 backdrop-blur-xl">
                <div className="text-xs text-zinc-500">{t('sections.latestRelease')}</div>
                <h2 className="mt-3 text-2xl font-semibold text-white">{releaseTitle}</h2>
                {releaseDate ? <p className="mt-2 text-sm text-zinc-400">{releaseDate}</p> : null}
                {streamingUrl ? (
                  <div className="mt-4">
                    <a
                      href={streamingUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-zinc-100 transition hover:border-red-500/40 hover:bg-red-500/10"
                    >
                      <PlatformMark name="bandlink" />
                      {t('actions.streaming')}
                    </a>
                  </div>
                ) : null}
              </article>
            ) : null}

            {nextEventLoading ? <HeroNextShowLoading t={t} /> : null}

            {!nextEventLoading && heroEvents.length === 0 ? (
              <EmptyUpcomingShows siteLinks={siteLinks} compact headingTag="h2" />
            ) : null}

            {!nextEventLoading
              ? heroEvents.map((event, index) => (
                  <HeroShowCard
                    key={event.id}
                    event={event}
                    locale={locale}
                    t={t}
                    eyebrowKey={index === 0 ? 'sections.nextShow' : 'sections.upcomingShows'}
                  />
                ))
              : null}
          </div>

          <div className="hidden md:block">
            <HeroMediaCard cardUrl={cardUrl} t={t} />
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          {onListen ? (
            <button type="button" onClick={onListen} className={listenClass}>
              {t('hero.primaryCta')}
            </button>
          ) : (
            <Link href="/music" className={listenClass}>
              {t('hero.primaryCta')}
            </Link>
          )}
          <Link
            href="/shows"
            className="rounded-full border border-white/12 bg-white/5 px-6 py-3 text-sm font-semibold text-zinc-100 transition hover:border-white/20 hover:bg-white/10"
          >
            {t('hero.secondaryCta')}
          </Link>
        </div>
      </div>
    </section>
  )
}