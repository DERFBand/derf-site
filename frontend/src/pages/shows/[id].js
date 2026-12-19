import Head from 'next/head'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useTranslation } from 'next-i18next'
import { useEffect, useState } from 'react'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'

import { useSiteSettings } from '../../context/SiteSettingsContext'
import { API_BASE_URL } from '../../lib/api'
import { fetchEvents } from '../../lib/contentApi'
import { catalogLang, dateLocale, DEFAULT_LOCALE } from '../../lib/locale'
import { buildPageTitle } from '../../lib/pageTitle'
import { formatShowDate } from '../../lib/showTime'

function formatDate(value, locale) {
  return formatShowDate(value, dateLocale(locale), {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function ShowDetails() {
  const router = useRouter()
  const { t, i18n } = useTranslation('common')
  const { siteName } = useSiteSettings()
  const [event, setEvent] = useState(null)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const lang = catalogLang(router.locale || DEFAULT_LOCALE)
  const showId = router.query.id

  useEffect(() => {
    if (!showId) return undefined
    let cancelled = false
    setLoading(true)
    setFailed(false)
    fetchEvents(lang)
      .then((events) => {
        if (cancelled) return
        const match = events.find((item) => String(item.id) === String(showId))
        setEvent(match || null)
      })
      .catch(() => {
        if (cancelled) return
        setEvent(null)
        setFailed(true)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [lang, showId])

  const place = event ? [event.venue, event.city].filter(Boolean).join(' · ') : ''

  return (
    <>
      <Head>
        <title>{buildPageTitle(event?.title || t('sections.shows'), siteName)}</title>
      </Head>

      <section className="mx-auto max-w-4xl px-4 py-12 md:px-6">
        <Link href="/shows" className="text-sm text-zinc-400 underline decoration-white/20 underline-offset-4">
          {t('shows.back')}
        </Link>

        {loading ? <p className="mt-8 text-sm text-zinc-400">{t('status.loading')}</p> : null}
        {failed ? <p className="mt-8 text-sm text-zinc-400">{t('status.failed')}</p> : null}
        {!loading && !failed && !event ? <p className="mt-8 text-sm text-zinc-400">{t('shows.missing')}</p> : null}

        {event ? (
          <article className="mt-8 overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-xl">
            {event.image_url ? (
              <img src={event.image_url} alt={event.title} className="aspect-[16/10] w-full object-cover" />
            ) : null}
            <div className="p-6 md:p-8">
              <p className="text-sm text-zinc-500">{formatDate(event.start_at, i18n.language || lang)}</p>
              <h1 className="mt-3 font-heading text-4xl text-white md:text-5xl">{event.title}</h1>
              {event.is_cancelled ? (
                <p className="mt-3 text-sm font-semibold uppercase tracking-[0.18em] text-red-400">{t('shows.cancelled')}</p>
              ) : null}
              {place ? <p className="mt-4 text-base text-zinc-300">{place}</p> : null}
              {event.description ? <p className="mt-5 max-w-3xl text-base leading-7 text-zinc-300">{event.description}</p> : null}
              <div className="mt-6 flex flex-wrap gap-3">
                {event.ticket_url ? (
                  <a href={event.ticket_url} target="_blank" rel="noreferrer" className="rounded-full bg-gradient-to-r from-red-600 to-rose-700 px-4 py-2 text-sm font-semibold text-white">
                    {t('actions.tickets')}
                  </a>
                ) : null}
                {event.source_url ? (
                  <a href={event.source_url} target="_blank" rel="noreferrer" className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-zinc-100">
                    {t('actions.source')}
                  </a>
                ) : null}
              </div>
            </div>
          </article>
        ) : null}
      </section>
    </>
  )
}

export async function getServerSideProps({ params, locale }) {
  const showId = params?.id
  if (!showId || !/^\d+$/.test(String(showId))) {
    return { notFound: true }
  }

  try {
    const lang = catalogLang(locale || DEFAULT_LOCALE)
    const response = await fetch(`${API_BASE_URL}/api/v1/events?lang=${encodeURIComponent(lang)}`)
    if (response.ok) {
      const events = await response.json()
      if (Array.isArray(events) && !events.some((item) => String(item.id) === String(showId))) {
        return { notFound: true }
      }
    }
  } catch {
    // The page still loads when the API is unreachable; the client fetch then decides.
  }

  return {
    props: {
      ...(await serverSideTranslations(locale || DEFAULT_LOCALE, ['common'])),
    },
  }
}
