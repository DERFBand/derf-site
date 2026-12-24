import Link from 'next/link'
import { useState } from 'react'
import { useTranslation } from 'next-i18next'

import { formatSongLanguages } from '../lib/catalog'
import { canPlayOnSite } from '../lib/embedUrl'
import { fetchSongs } from '../lib/contentApi'
import { dateLocale, DEFAULT_LOCALE } from '../lib/locale'
import { songHref } from '../lib/songSlug'
import { useLocalizedCatalog } from '../lib/useLocalizedCatalog'
import SiteEmbed from './SiteEmbed'
import SongStill from './SongStill'

const EMPTY_SONGS = []

export default function SongList({ initialSongs = EMPTY_SONGS, catalogLang: staticLang = null }) {
  const { t, i18n } = useTranslation('common')
  const locale = dateLocale(i18n.language || DEFAULT_LOCALE)
  const { value: songs } = useLocalizedCatalog({
    staticLang,
    initialValue: initialSongs,
    fetchValue: fetchSongs,
  })
  const [activeId, setActiveId] = useState(null)

  const list = songs || []
  if (!list.length) return null

  return (
    <ul className="mt-5 space-y-3">
      {list.map((song) => {
        const canPlay = canPlayOnSite(song.playback_url)
        const isPlaying = activeId === song.id
        const href = songHref(song.slug)
        return (
          <li key={song.id || song.slug || song.title} className="border-b border-white/8 pb-3 last:border-b-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-3">
                {song.image_url ? (
                  <SongStill src={song.image_url} alt={song.title} layout="thumbnail" />
                ) : null}
                {href ? (
                  <Link href={href} className="text-sm font-semibold text-white transition hover:text-red-300">
                    {song.title}
                  </Link>
                ) : (
                  <span className="text-sm font-semibold text-white">{song.title}</span>
                )}
              </span>
              <span className="flex items-center gap-3">
                <span className="text-xs text-zinc-500">{formatSongLanguages(song.language, t, locale)}</span>
                {song.is_live ? <span className="text-xs text-zinc-500">{t('music.playedLive')}</span> : null}
                {canPlay ? (
                  <button
                    type="button"
                    onClick={() => setActiveId(isPlaying ? null : song.id)}
                    className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-zinc-100 hover:border-white/20"
                  >
                    {isPlaying ? t('actions.closePlayer') : t('actions.play')}
                  </button>
                ) : null}
              </span>
            </div>
            {isPlaying ? (
              <div className="mt-3">
                <SiteEmbed url={song.playback_url} title={song.title} />
              </div>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}