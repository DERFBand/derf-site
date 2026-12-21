import Link from 'next/link'
import PageHead from '../components/PageHead'
import { useTranslation } from 'next-i18next'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'

import CatalogStatus from '../components/CatalogStatus'
import PlatformMark from '../components/PlatformMark'
import ReleaseCover from '../components/ReleaseCover'
import SiteEmbed from '../components/SiteEmbed'
import SongPlayback from '../components/SongPlayback'
import { canPlayOnSite, playsAudioOnSite } from '../lib/embedUrl'
import { useSiteSettings } from '../context/SiteSettingsContext'
import { fetchReleases, fetchSongs } from '../lib/contentApi'
import { buildCatalogStaticResult, loadMusicCatalog } from '../lib/contentServer'
import { formatSongLanguages } from '../lib/catalog'
import { catalogLang, dateLocale, DEFAULT_LOCALE } from '../lib/locale'
import { buildPageTitle } from '../lib/pageTitle'
import { formatReleaseDate } from '../lib/releaseDate'
import { authorLabel } from '../lib/songAuthors'
import { songHref } from '../lib/songSlug'
import { useLocalizedCatalog } from '../lib/useLocalizedCatalog'

const EMPTY_RELEASES = []
const EMPTY_SONGS = []

async function fetchMusicCatalog(lang) {
  const [releases, songs] = await Promise.all([fetchReleases(lang), fetchSongs(lang)])
  return { releases, songs }
}

export default function Music({
  initialReleases = EMPTY_RELEASES,
  initialSongs = EMPTY_SONGS,
  catalogLang: staticLang = null,
  catalogFailed = false,
}) {
  const { t, i18n } = useTranslation('common')
  const { siteName } = useSiteSettings()
  const { value, loading, failed } = useLocalizedCatalog({
    staticLang,
    initialValue: { releases: initialReleases, songs: initialSongs },
    fetchValue: fetchMusicCatalog,
    initiallyFailed: catalogFailed,
  })
  const releases = value?.releases || []
  const songs = value?.songs || []
  const lang = catalogLang(i18n.language || DEFAULT_LOCALE)

  const primaryRelease = releases[0] || null

  return (
    <>
      <PageHead
        title={buildPageTitle(t('sections.music'), siteName)}
        description={t('meta.pages.music')}
        locale={i18n.language}
        defaultLocale={DEFAULT_LOCALE}
        path="/music"
      />

      <section className="mx-auto max-w-7xl px-4 py-12 md:px-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="text-xs text-zinc-500">{t('brand')}</div>
            <h1 className="mt-3 font-heading text-5xl text-white md:text-6xl">{t('sections.music')}</h1>
          </div>
          {primaryRelease?.external_url ? (
            <a href={primaryRelease.external_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-5 py-3 text-sm font-semibold text-zinc-100 hover:border-white/20">
              <PlatformMark name="bandlink" />
              {t('actions.openRelease')}
            </a>
          ) : null}
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {releases.map((release) => (
            <article key={release.id} className="overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-xl transition hover:-translate-y-1 hover:border-red-500/30">
              <ReleaseCover src={release.cover_url} alt={release.title || t('sections.music')} />
              <div className="p-5">
                <h2 className="text-2xl font-semibold text-white">{release.title}</h2>
                {release.release_date ? <p className="mt-3 text-sm text-zinc-500">{formatReleaseDate(release.release_date, i18n.language || lang)}</p> : null}
                {canPlayOnSite(release.playback_url) ? (
                  <div className="mt-5">
                    <SiteEmbed url={release.playback_url} title={release.title || t('sections.music')} />
                  </div>
                ) : null}
                <div className="mt-5 flex flex-wrap gap-3">
                  {(release.streaming_links || []).map((link) => (
                    <a key={link.service} href={link.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-zinc-100 hover:border-white/20">
                      <PlatformMark name={link.service} />
                      {t(`music.services.${link.service}`)}
                    </a>
                  ))}
                  {(release.unavailable_services || []).map((service) => (
                    <span key={service} className="rounded-full border border-white/10 px-4 py-2 text-sm text-zinc-500">
                      {t('music.notOnService', { service: t(`music.services.${service}`) })}
                    </span>
                  ))}
                  {release.external_url ? (
                    <a href={release.external_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-zinc-100 hover:border-white/20">
                      <PlatformMark name="bandlink" />
                      {t('actions.openRelease')}
                    </a>
                  ) : null}
                </div>
                {(release.streaming_links || []).some((link) => link.service === 'youtube-music') ? (
                  <p className="mt-3 text-xs leading-5 text-zinc-500">{t('music.youtubeMusicTopic')}</p>
                ) : null}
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
            const language = formatSongLanguages(song.language, t, dateLocale(i18n.language || lang))
            const author = authorLabel(song.author, t)
            const href = songHref(song.slug)
            return (
              <article key={song.id} className="overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-xl">
                <SongPlayback imageUrl={song.image_url} playbackUrl={song.playback_url} title={song.title} />
                <div className="p-5">
                  <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                    <div>
                      <h3 className="text-2xl font-semibold text-white">
                        {href ? (
                          <Link
                            href={href}
                            className="text-white transition hover:text-red-300"
                          >
                            {song.title}
                          </Link>
                        ) : song.title}
                      </h3>
                      <p className="mt-2 text-sm text-zinc-400">
                        {[language, author, song.year_label].filter(Boolean).join(' · ')}
                      </p>
                      {song.is_live ? <p className="mt-2 text-sm text-zinc-500">{t('music.playedLive')}</p> : null}
                      {song.duration ? <p className="mt-2 text-sm text-zinc-500">{t('music.duration')}: {song.duration}</p> : null}
                      {song.recording_credit ? <p className="mt-3 text-xs leading-5 text-zinc-500">{song.recording_credit}</p> : null}
                    </div>
                    {song.source_url ? (
                      <a href={song.source_url} target="_blank" rel="noreferrer" className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-zinc-100">
                        {song.is_live ? t('music.liveVideo') : t('music.lyrics')}
                      </a>
                    ) : null}
                  </div>
                  {playsAudioOnSite(song.playback_url) ? (
                    <div className="mt-5">
                      <SiteEmbed url={song.playback_url} title={song.title} />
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
  const pageLocale = locale || DEFAULT_LOCALE
  const lang = catalogLang(pageLocale)
  const translations = await serverSideTranslations(pageLocale, ['common'])
  try {
    const { releases, songs } = await loadMusicCatalog(lang)
    return buildCatalogStaticResult(translations, lang, {
      initialReleases: releases,
      initialSongs: songs,
    })
  } catch {
    return buildCatalogStaticResult(translations, lang, {
      initialReleases: [],
      initialSongs: [],
      catalogFailed: true,
    }, true)
  }
}