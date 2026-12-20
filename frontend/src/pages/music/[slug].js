import Link from 'next/link'
import { useRouter } from 'next/router'
import { useTranslation } from 'next-i18next'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'

import PageHead from '../../components/PageHead'
import SiteEmbed from '../../components/SiteEmbed'
import SongLyrics from '../../components/SongLyrics'
import SongPlayback from '../../components/SongPlayback'
import { playsAudioOnSite } from '../../lib/embedUrl'
import { formatSongLanguages } from '../../lib/catalog'
import { fetchSong } from '../../lib/contentApi'
import { catalogLang, dateLocale, DEFAULT_LOCALE } from '../../lib/locale'
import { buildSongMetaDescription } from '../../lib/pageMeta'
import { buildPageTitle } from '../../lib/pageTitle'
import { authorLabel } from '../../lib/songAuthors'
import { isSongSlug, songHref } from '../../lib/songSlug'
import { useSiteSettings } from '../../context/SiteSettingsContext'

function SongDetails({ song, failed }) {
  const router = useRouter()
  const { t, i18n } = useTranslation('common')
  const { siteName } = useSiteSettings()
  const locale = router.locale || DEFAULT_LOCALE
  const lang = catalogLang(locale)
  const language = song
    ? formatSongLanguages(song.language, t, dateLocale(i18n.language || lang))
    : ''
  const author = song ? authorLabel(song.author, t) : ''
  const pageTitle = buildPageTitle(song?.title || t('sections.music'), siteName)
  const description = song
    ? buildSongMetaDescription(song, {
        language,
        author,
        liveLabel: t('music.playedLive'),
        durationLabel: t('music.duration'),
      })
    : t('meta.pages.music')

  return (
    <>
      <PageHead
        title={pageTitle}
        description={description}
        image={song?.image_url || undefined}
        path={songHref(song?.slug) || undefined}
        locale={locale}
        defaultLocale={router.defaultLocale || DEFAULT_LOCALE}
      />

      <section className="mx-auto max-w-4xl px-4 py-12 md:px-6">
        <Link href="/music" className="text-sm text-zinc-400 underline decoration-white/20 underline-offset-4">
          {t('music.back')}
        </Link>

        {failed ? <p className="mt-8 text-sm text-zinc-400">{t('status.failed')}</p> : null}
        {!failed && !song ? <p className="mt-8 text-sm text-zinc-400">{t('music.missing')}</p> : null}

        {song ? (
          <article className="mt-8 overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-xl">
            <SongPlayback imageUrl={song.image_url} playbackUrl={song.playback_url} title={song.title} />
            <div className="p-6 md:p-8">
              <div className="text-xs text-zinc-500">{t('brand')}</div>
              <h1 className="mt-3 font-heading text-4xl text-white md:text-5xl">{song.title}</h1>
              {language ? <p className="mt-4 text-sm text-zinc-400">{language}</p> : null}
              <p className="mt-2 text-sm text-zinc-400">
                {[author, song.year_label].filter(Boolean).join(' · ')}
              </p>
              {song.is_live ? <p className="mt-3 text-sm text-zinc-500">{t('music.playedLive')}</p> : null}
              {song.duration ? (
                <p className="mt-3 text-sm text-zinc-500">
                  {t('music.duration')}: {song.duration}
                </p>
              ) : null}
              {song.recording_credit ? (
                <p className="mt-4 text-xs leading-5 text-zinc-500">{song.recording_credit}</p>
              ) : null}
              {song.lyrics ? (
                <div className="mt-6">
                  <h2 className="text-xs text-zinc-500">{t('music.lyricsTitle')}</h2>
                  <div className="mt-3">
                    <SongLyrics lyrics={song.lyrics} />
                  </div>
                </div>
              ) : null}
              <div className="mt-6 flex flex-wrap gap-3">
                {song.source_url ? (
                  <a
                    href={song.source_url}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-zinc-100"
                  >
                    {song.is_live ? t('music.liveVideo') : t('music.lyrics')}
                  </a>
                ) : null}
              </div>
              {playsAudioOnSite(song.playback_url) ? (
                <div className="mt-6">
                  <SiteEmbed url={song.playback_url} title={song.title} />
                </div>
              ) : null}
            </div>
          </article>
        ) : null}
      </section>
    </>
  )
}

export default SongDetails

export async function getServerSideProps({ params, locale }) {
  const slug = params?.slug
  if (!isSongSlug(slug)) {
    return { notFound: true }
  }

  let song = null
  let failed = false
  try {
    song = await fetchSong(slug, catalogLang(locale || DEFAULT_LOCALE))
  } catch (error) {
    if (error?.response?.status === 404) {
      return { notFound: true }
    }
    failed = true
  }

  return {
    props: {
      song,
      failed,
      ...(await serverSideTranslations(locale || DEFAULT_LOCALE, ['common'])),
    },
  }
}