import PageHead from '../../components/PageHead'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useTranslation } from 'next-i18next'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'

import JsonLd from '../../components/JsonLd'
import ShowImage from '../../components/ShowImage'
import { useSiteSettings } from '../../context/SiteSettingsContext'
import { fetchEvents } from '../../lib/contentApi'
import { catalogLang, dateLocale, DEFAULT_LOCALE } from '../../lib/locale'
import { buildShowMetaDescription } from '../../lib/pageMeta'
import { buildPageTitle } from '../../lib/pageTitle'
import { buildMusicEventJsonLd } from '../../lib/structuredData'
import { formatShowDate, offersShowTickets } from '../../lib/showTime'

function formatDate(value, locale) {
  return formatShowDate(value, dateLocale(locale), {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function ShowDetails({ event, failed, metaDescription }) {
  const router = useRouter()
  const { t, i18n } = useTranslation('common')
  const { siteName } = useSiteSettings()
  const lang = catalogLang(router.locale || DEFAULT_LOCALE)
  const place = event ? [event.venue, event.city].filter(Boolean).join(' · ') : ''
  const pageTitle = buildPageTitle(event?.title || t('sections.shows'), siteName)
  const musicEventJsonLd = event ? buildMusicEventJsonLd(event) : null

  return (
    <>
      <PageHead
        title={pageTitle}
        description={metaDescription || (event ? buildShowMetaDescription(event) : t('meta.pages.shows'))}
        image={event?.image_url || undefined}
        path={event ? `/shows/${event.id}` : undefined}
      />
      {musicEventJsonLd ? <JsonLd data={musicEventJsonLd} /> : null}

      <section className="mx-auto max-w-4xl px-4 py-12 md:px-6">
        <Link href="/shows" className="text-sm text-zinc-400 underline decoration-white/20 underline-offset-4">
          {t('shows.back')}
        </Link>

        {failed ? <p className="mt-8 text-sm text-zinc-400">{t('status.failed')}</p> : null}
        {!failed && !event ? <p className="mt-8 text-sm text-zinc-400">{t('shows.missing')}</p> : null}

        {event ? (
          <article className="mt-8 overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-xl">
            {event.image_url ? (
              <ShowImage src={event.image_url} alt={event.title} className="mx-auto h-auto w-full max-h-[80vh]" />
            ) : null}
            <div className="p-6 md:p-8">
              <p className="text-sm text-zinc-500">{formatDate(event.start_at, i18n.language || lang)}</p>
              <h1 className="mt-3 font-heading text-4xl text-white md:text-5xl">{event.title}</h1>
              {event.is_cancelled ? (
                <p className="mt-3 text-sm font-semibold text-red-400">{t('shows.cancelled')}</p>
              ) : null}
              {place ? <p className="mt-4 text-base text-zinc-300">{place}</p> : null}
              {event.description ? <p className="mt-5 max-w-3xl text-base leading-7 text-zinc-300">{event.description}</p> : null}
              <div className="mt-6 flex flex-wrap gap-3">
                {offersShowTickets(event) ? (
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

  let event = null
  let failed = false
  try {
    const events = await fetchEvents(catalogLang(locale || DEFAULT_LOCALE))
    event = events.find((item) => String(item.id) === String(showId)) || null
    if (!event) {
      return { notFound: true }
    }
  } catch {
    failed = true
  }

  return {
    props: {
      event,
      failed,
      metaDescription: event ? buildShowMetaDescription(event) : '',
      ...(await serverSideTranslations(locale || DEFAULT_LOCALE, ['common'])),
    },
  }
}