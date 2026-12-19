import Head from 'next/head'
import { useRouter } from 'next/router'
import { useTranslation } from 'next-i18next'
import { useEffect, useState } from 'react'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'

import CatalogStatus from '../components/CatalogStatus'
import SiteEmbed from '../components/SiteEmbed'
import SongLyrics from '../components/SongLyrics'
import { embedSrc } from '../lib/embedUrl'
import { useSiteSettings } from '../context/SiteSettingsContext'
import { fetchReleases, fetchSongs } from '../lib/contentApi'
import { catalogLang, dateLocale, DEFAULT_LOCALE } from '../lib/locale'
import { buildPageTitle } from '../lib/pageTitle'

function formatDate(value, locale) {
  if (!value) return null
  return new Intl.DateTimeFormat(dateLocale(locale), { year: 'numeric', month: 'long', day: 'numeric' }).format(new Date(value))
}

function languageLabel(language, t, locale) {
  if (!language) return null
  const codes = language.split(',').filter(Boolean)
  const names = codes.map((code) => t(`music.languages.${code}`))
  if (!names.length) return null
  if (names.length === 1) return names[0]
  return t('music.languageSections', {
    primary: names[0],
    rest: new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(names.slice(1)),
  })
}

const AUTHOR_KEYS = {
  'Alexey Dobrov': 'music.authors.alexeyDobrov',
  'Andrey Filippov': 'music.authors.andreyFilippov',
}

function authorLabel(author, t) {
  if (!author) return null
  const key = AUTHOR_KEYS[author]
  return key ? t(key) : author
}

export default function Music() {
  const router = useRouter()
  const { t, i18n } = useTranslation('common')
  const { siteName } = useSiteSettings()
  const [releases, setReleases] = useState([])
  const [songs, setSongs] = useState([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const lang = catalogLang(router.locale || DEFAULT_LOCALE)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setFailed(false)
    Promise.all([fetchReleases(lang), fetchSongs()])
      .then(([releaseData, songData]) => {
        if (cancelled) return
        setReleases(releaseData)
        setSongs(songData)
      })
      .catch(() => {
        if (cancelled) return
        setReleases([])
        setSongs([])
        setFailed(true)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [lang])

  const primaryRelease = releases[0] || null

  return (
    <>
      <Head>
        <title>{buildPageTitle(t('sections.music'), siteName)}</title>
      </Head>

      <section className="mx-auto max-w-7xl px-4 py-12 md:px-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="text-xs text-zinc-500">{t('brand')}</div>
            <h1 className="mt-3 font-heading text-5xl text-white md:text-6xl">{t('sections.music')}</h1>
          </div>
          {primaryRelease?.external_url ? (
            <a href={primaryRelease.external_url} target="_blank" rel="noreferrer" className="rounded-full border border-white/10 bg-white/5 px-5 py-3 text-sm font-semibold text-zinc-100 hover:border-white/20">
              {t('actions.openRelease')}
            </a>
          ) : null}
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {releases.map((release) => (
            <article key={release.id} className="overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-xl transition hover:-translate-y-1 hover:border-red-500/30">
              <div className="aspect-[16/10] bg-gradient-to-br from-zinc-900 via-zinc-950 to-black">
                {release.cover_url ? <img src={release.cover_url} alt={release.title || t('sections.music')} className="h-full w-full object-cover" /> : null}
              </div>
              <div className="p-5">
                <h2 className="text-2xl font-semibold text-white">{release.title || t('empty.releases')}</h2>
                {release.release_date ? <p className="mt-3 text-sm text-zinc-500">{formatDate(release.release_date, i18n.language || lang)}</p> : null}
                {embedSrc(release.playback_url) ? (
                  <div className="mt-5">
                    <SiteEmbed url={release.playback_url} title={release.title || t('sections.music')} />
                  </div>
                ) : null}
                <div className="mt-5 flex flex-wrap gap-3">
                  {release.external_url ? (
                    <a href={release.external_url} target="_blank" rel="noreferrer" className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-zinc-100 hover:border-white/20">
                      {t('actions.openRelease')}
                    </a>
                  ) : null}
                </div>
                {release.description ? <p className="mt-4 text-xs leading-5 text-zinc-500">{release.description}</p> : null}
              </div>
            </article>
          ))}
          <CatalogStatus
            loading={loading}
            failed={failed}
            empty={!releases.length}
            loadingLabel={t('status.loading')}
            failedLabel={t('status.failed')}
            emptyLabel={t('empty.releases')}
          />
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-16 md:px-6">
        <h2 className="font-heading text-4xl text-white">{t('sections.songs')}</h2>
        <div className="mt-8 grid gap-4">
          {songs.map((song) => {
            const language = languageLabel(song.language, t, i18n.language || lang)
            const author = authorLabel(song.author, t)
            return (
              <article key={song.id} className="overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-xl">
                {song.image_url ? (
                  <div className="aspect-[16/10] bg-gradient-to-br from-zinc-900 via-zinc-950 to-black">
                    <img src={song.image_url} alt={song.title} className="h-full w-full object-cover" />
                  </div>
                ) : null}
                <div className="p-5">
                  <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                    <div>
                      <h3 className="text-2xl font-semibold text-white">{song.title}</h3>
                      <p className="mt-2 text-sm text-zinc-400">
                        {[language, author, song.year_label].filter(Boolean).join(' · ')}
                      </p>
                      {song.is_live ? <p className="mt-2 text-sm text-zinc-500">{t('music.playedLive')}</p> : null}
                      {song.duration ? <p className="mt-2 text-sm text-zinc-500">{t('music.duration')}: {song.duration}</p> : null}
                      {song.recording_credit ? <p className="mt-3 text-xs leading-5 text-zinc-500">{t('music.recordingCredit')}</p> : null}
                    </div>
                    {song.source_url ? (
                      <a href={song.source_url} target="_blank" rel="noreferrer" className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-zinc-100">
                        {song.is_live ? t('music.liveVideo') : t('actions.source')}
                      </a>
                    ) : null}
                  </div>
                  {embedSrc(song.playback_url) ? (
                    <div className="mt-5">
                      <SiteEmbed url={song.playback_url} title={song.title} />
                    </div>
                  ) : null}
                  {song.lyrics ? (
                    <div className="mt-5">
                      <h4 className="text-xs uppercase tracking-[0.18em] text-zinc-500">{t('music.lyricsTitle')}</h4>
                      <div className="mt-3">
                        <SongLyrics lyrics={song.lyrics} />
                      </div>
                    </div>
                  ) : null}
                </div>
              </article>
            )
          })}
          <CatalogStatus
            loading={loading}
            failed={failed}
            empty={!songs.length}
            loadingLabel={t('status.loading')}
            failedLabel={t('status.failed')}
            emptyLabel={t('empty.songs')}
          />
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
