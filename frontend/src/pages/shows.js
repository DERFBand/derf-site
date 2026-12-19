import Head from 'next/head'
import { useRouter } from 'next/router'
import { useTranslation } from 'next-i18next'
import { useEffect, useMemo, useState } from 'react'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'

import CatalogStatus from '../components/CatalogStatus'
import EventCard from '../components/EventCard'
import JsonLd from '../components/JsonLd'
import { useSiteSettings } from '../context/SiteSettingsContext'
import { fetchEvents } from '../lib/contentApi'
import { catalogLang, DEFAULT_LOCALE } from '../lib/locale'
import { buildPageTitle } from '../lib/pageTitle'
import { fetchEventsOnServer } from '../lib/serverFetch'
import { buildMusicEventsGraph } from '../lib/structuredData'
import { isUpcomingShow } from '../lib/showTime'

export default function Shows({ initialEvents = [] }) {
  const router = useRouter()
  const { t, i18n } = useTranslation('common')
  const { siteName } = useSiteSettings()
  const [events, setEvents] = useState(initialEvents)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const lang = catalogLang(router.locale || DEFAULT_LOCALE)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setFailed(false)
    fetchEvents(lang)
      .then((data) => {
        if (!cancelled) setEvents(data)
      })
      .catch(() => {
        if (!cancelled) {
          setEvents([])
          setFailed(true)
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [lang])

  const { upcoming, past } = useMemo(() => {
    const now = new Date()
    const upcomingItems = []
    const pastItems = []
    for (const event of events) {
      if (isUpcomingShow(event.start_at, now)) upcomingItems.push(event)
      else pastItems.push(event)
    }
    upcomingItems.sort((left, right) => String(left.start_at).localeCompare(String(right.start_at)))
    pastItems.sort((left, right) => String(right.start_at).localeCompare(String(left.start_at)))
    return { upcoming: upcomingItems, past: pastItems }
  }, [events])

  const musicEventsJsonLd = buildMusicEventsGraph(events)

  return (
    <>
      <Head>
        <title>{buildPageTitle(t('sections.shows'), siteName)}</title>
        {musicEventsJsonLd ? <JsonLd data={musicEventsJsonLd} /> : null}
      </Head>

      <section className="mx-auto max-w-7xl px-4 py-12 md:px-6">
        <div className="text-xs text-zinc-500">{t('brand')}</div>
        <h1 className="mt-3 font-heading text-5xl text-white md:text-6xl">{t('sections.shows')}</h1>

        <div className="mt-10 space-y-10">
          <div>
            <h2 className="text-2xl font-semibold text-white">{t('sections.upcomingShows')}</h2>
            <div className="mt-5 space-y-4">
              {upcoming.map((event) => (
                <EventCard key={event.id} event={event} locale={i18n.language || lang} openDetails />
              ))}
              <CatalogStatus
                loading={loading}
                failed={failed}
                empty={!upcoming.length}
                loadingLabel={t('status.loading')}
                failedLabel={t('status.failed')}
                emptyLabel={t('empty.upcomingShows')}
              />
            </div>
          </div>

          <div>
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

export async function getServerSideProps({ locale }) {
  const lang = catalogLang(locale || DEFAULT_LOCALE)
  const initialEvents = await fetchEventsOnServer(lang)
  return {
    props: {
      ...(await serverSideTranslations(lang, ['common'])),
      initialEvents,
    },
  }
}
