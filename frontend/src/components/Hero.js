import Link from 'next/link'
import { useTranslation } from 'next-i18next'

import PlatformMark from './PlatformMark'
import ShowImage from './ShowImage'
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

function HeroShowCard({ event, locale, t, compact = false }) {
  const showPlace = [event?.venue, event?.city].filter(Boolean).join(' · ')
  const showDate = event?.start_at ? formatEventDate(event.start_at, locale) : ''
  const showHref = event?.id ? `/shows/${event.id}` : null
  if (!showHref) return null

  if (compact) {
    return (
      <article
        className="rounded-3xl border border-white/10 bg-black/45 p-5 backdrop-blur-xl"
        data-prerender-upcoming="true"
      >
        <div className="text-xs text-zinc-500">{t('sections.alsoUpcoming')}</div>
        <Link href={showHref} className="mt-3 block">
          <h2 className="text-xl font-semibold text-white">{event.title}</h2>
        </Link>
        <div className="mt-2 space-y-1 text-sm leading-6 text-zinc-400">
          {showPlace ? <p>{showPlace}</p> : null}
          {showDate ? <p>{showDate}</p> : null}
        </div>
        <div className="mt-4">
          <Link
            href={showHref}
            className="inline-flex rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-zinc-100"
          >
            {t('actions.showDetails')}
          </Link>
        </div>
      </article>
    )
  }

  return (
    <article
      className="overflow-hidden rounded-3xl border border-white/10 bg-black/45 backdrop-blur-xl"
      data-prerender-upcoming="true"
    >
      {event?.image_url ? (
        <ShowImage src={event.image_url} alt={event.title || t('sections.nextShow')} layout="square" />
      ) : null}
      <div className="p-5">
        <div className="text-xs text-zinc-500">{t('sections.nextShow')}</div>
        <Link href={showHref} className="mt-3 block">
          <h2 className="text-2xl font-semibold text-white">{event.title}</h2>
        </Link>
        {showPlace || showDate || event?.description ? (
          <div className="mt-3 space-y-1 text-sm leading-6 text-zinc-400">
            {showPlace ? <p>{showPlace}</p> : null}
            {showDate ? <p>{showDate}</p> : null}
            {event?.description ? <p>{event.description}</p> : null}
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

export default function Hero({
  latestRelease,
  nextEvent,
  alsoUpcoming = [],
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
  const showHref = nextEvent?.id ? `/shows/${nextEvent.id}` : null
  const moreShows = (alsoUpcoming || []).filter((event) => event?.id)
  const heroCardCount = (releaseTitle ? 1 : 0) + (showHref ? 1 : 0) + (!releaseTitle && showHref ? moreShows.length : 0)
  const heroGridCols = heroCardCount > 1 ? 'md:grid-cols-2' : 'md:grid-cols-1'
  const photoUrl = backgroundImage || HERO_PHOTO_URL
  const cardUrl = cardImage || HERO_CARD_PHOTO_URL
  const listenClass = 'rounded-full bg-gradient-to-r from-red-600 to-rose-700 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-red-950/30 transition hover:-translate-y-0.5'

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
      <div className="relative mx-auto grid min-h-[calc(100vh-var(--header-height))] max-w-7xl items-center gap-10 px-4 py-16 md:grid-cols-[1.2fr_0.8fr] md:px-6 md:py-24">
        <div className="max-w-3xl space-y-8">
          <div className="space-y-4">
            <div className="inline-flex rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-zinc-300 backdrop-blur">
              {t('hero.eyebrow')}
            </div>
            <h1 className="font-heading text-6xl leading-none tracking-[0.18em] text-white drop-shadow-[0_14px_40px_rgba(0,0,0,0.65)] sm:text-7xl lg:text-8xl">
              {t('brand')}
            </h1>
            <p className="max-w-2xl text-base leading-7 text-zinc-300 sm:text-lg">{t('hero.body')}</p>
          </div>

          <div className={`grid gap-4 ${heroGridCols}`}>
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

            {showHref ? (
              <div className="space-y-4">
                <HeroShowCard event={nextEvent} locale={locale} t={t} />
                {releaseTitle && moreShows.length ? (
                  <div className="rounded-3xl border border-white/10 bg-black/40 p-4 backdrop-blur-xl">
                    <div className="text-xs text-zinc-500">{t('sections.alsoUpcoming')}</div>
                    <ul className="mt-3 space-y-2">
                      {moreShows.map((event) => (
                        <li key={event.id}>
                          <Link
                            href={`/shows/${event.id}`}
                            className="group block rounded-2xl border border-white/8 bg-black/25 px-3 py-2 transition hover:border-red-500/25"
                          >
                            <div className="text-sm font-semibold text-white group-hover:text-red-200">{event.title}</div>
                            {event.start_at ? (
                              <div className="mt-0.5 text-xs text-zinc-400">{formatEventDate(event.start_at, locale)}</div>
                            ) : null}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            ) : nextEventLoading ? (
              <HeroNextShowLoading t={t} />
            ) : (
              <EmptyUpcomingShows siteLinks={siteLinks} compact headingTag="h2" />
            )}

            {!releaseTitle && showHref
              ? moreShows.map((event) => (
                  <HeroShowCard key={event.id} event={event} locale={locale} t={t} compact />
                ))
              : null}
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
            <Link href="/shows" className="rounded-full border border-white/12 bg-white/5 px-6 py-3 text-sm font-semibold text-zinc-100 transition hover:border-white/20 hover:bg-white/10">
              {t('hero.secondaryCta')}
            </Link>
          </div>
        </div>

        <div className="hidden md:block">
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
        </div>
      </div>
    </section>
  )
}