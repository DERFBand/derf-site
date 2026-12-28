import PageHead from '../components/PageHead'
import { useTranslation } from 'next-i18next'
import { useEffect, useMemo, useState } from 'react'

import CatalogStatus from '../components/CatalogStatus'
import EmptyUpcomingShows from '../components/EmptyUpcomingShows'
import EventCard from '../components/EventCard'
import JsonLd from '../components/JsonLd'
import { useSiteSettings } from '../context/SiteSettingsContext'
import { fetchEvents, fetchSiteLinks } from '../lib/contentApi'
import { catalogLang, DEFAULT_LOCALE } from '../lib/locale'
import { buildPageTitle } from '../lib/pageTitle'
import { pickFeaturedPastEvent } from '../lib/featuredPastShow'
import { usePrerenderReady } from '../lib/usePrerenderReady'
import { buildMusicEventsGraph } from '../lib/structuredData'
import { isUpcomingShow } from '../lib/showTime'
import { useLocalizedCatalog } from '../lib/useLocalizedCatalog'

const EMPTY_EVENTS = []

export default function Shows({
  initialEvents = EMPTY_EVENTS,
  initialSiteLinks = [],
  catalogLang: staticCatalogLang = null,
  catalogFailed = false,
}) {
  const { t, i18n } = useTranslation('common')
  const { siteName } = useSiteSettings()
  const [siteLinks, setSiteLinks] = useState(initialSiteLinks)
  const { value: events, loading, failed } = useLocalizedCatalog({
    staticLang: staticCatalogLang,
    initialValue: initialEvents,
    fetchValue: fetchEvents,
    initiallyFailed: catalogFailed,
    // Catalogue JSON is reseeded after the isolated SSG build during deploy; refetch so
    // /shows cards match the live API (posters, not pre-reseed video thumbs).
    forceClientFetch: true,
  })
  const lang = catalogLang(i18n.language || DEFAULT_LOCALE)
  useEffect(() => {
    if (staticCatalogLang === lang && initialSiteLinks.length) return undefined
    fetchSiteLinks(lang)
      .then((links) => setSiteLinks(links || []))
      .catch(() => setSiteLinks([]))
    return undefined
  }, [lang, staticCatalogLang, initialSiteLinks.length])
  usePrerenderReady(!loading)

  const { upcoming, past } = useMemo(() => {
    const now = new Date()
    const upcomingItems = []
    const pastItems = []
    for (const event of events || []) {
      if (isUpcomingShow(event.start_at, now)) upcomingItems.push(event)
      else pastItems.push(event)
    }
    upcomingItems.sort((left, right) => String(left.start_at).localeCompare(String(right.start_at)))
    pastItems.sort((left, right) => String(right.start_at).localeCompare(String(left.start_at)))
    return { upcoming: upcomingItems, past: pastItems }
  }, [events])

  const musicEventsJsonLd = buildMusicEventsGraph(events)
  const featuredPastEvent = pickFeaturedPastEvent(past)

  return (
    <>
      <PageHead
        title={buildPageTitle(t('sections.shows'), siteName)}
        description={t('meta.pages.shows')}
      />
      {musicEventsJsonLd ? <JsonLd data={musicEventsJsonLd} /> : null}

      <section className="mx-auto max-w-7xl px-4 py-12 md:px-6">
        <div className="text-xs text-zinc-500">{t('brand')}</div>
        <h1 className="mt-3 font-heading text-5xl text-white md:text-6xl">{t('sections.shows')}</h1>

        <div className="mt-10 space-y-10">
          <div>
            <h2 className="text-2xl font-semibold text-white">{t('sections.upcomingShows')}</h2>
            <div className="mt-5 space-y-4">
              {upcoming.map((event) => (
                <EventCard key={event.id} event={event} locale={i18n.language || lang} />
              ))}
              <CatalogStatus
                loading={loading}
                failed={failed}
                empty={false}
                loadingLabel={t('status.loading')}
                failedLabel={t('status.failed')}
                emptyLabel=""
              />
              {!loading && !failed && !upcoming.length ? (
                <EmptyUpcomingShows siteLinks={siteLinks} featuredPastEvent={featuredPastEvent} />
              ) : null}
            </div>
          </div>

          <div id="past-shows">
            <h2 className="text-2xl font-semibold text-white">{t('sections.pastShows')}</h2>
            <div className="mt-5 space-y-4">
              {past.map((event) => (
                <EventCard key={event.id} event={event} locale={i18n.language || lang} />
              ))}
              <CatalogStatus
                loading={loading}
                failed={failed}
                empty={!past.length}
                loadingLabel={t('status.loading')}
                failedLabel={t('status.failed')}
                emptyLabel={t('empty.pastShows')}
              />
            </div>
          </div>
        </div>
      </section>
    </>
  )
}

export async function getStaticProps({ locale }) {
  const { buildCatalogPageProps } = await import('../lib/catalogStaticPaths.server')
  const { loadEvents, loadSiteLinks } = await import('../lib/contentServer')
  return buildCatalogPageProps(
    locale,
    async (lang) => {
      const [initialEvents, initialSiteLinks] = await Promise.all([
        loadEvents(lang),
        loadSiteLinks(lang),
      ])
      return { initialEvents, initialSiteLinks }
    },
    { initialEvents: EMPTY_EVENTS, initialSiteLinks: [] },
  )
}
