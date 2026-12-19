import { useEffect, useState } from 'react'
import { useTranslation } from 'next-i18next'

import { formatSongLanguages } from '../lib/catalog'
import { embedSrc } from '../lib/embedUrl'
import { fetchSongs } from '../lib/contentApi'
import { dateLocale, DEFAULT_LOCALE } from '../lib/locale'
import SiteEmbed from './SiteEmbed'

export default function SongList() {
  const { t, i18n } = useTranslation('common')
  const locale = dateLocale(i18n.language || DEFAULT_LOCALE)
  const [songs, setSongs] = useState([])
  const [activeId, setActiveId] = useState(null)

  useEffect(() => {
    let cancelled = false
    fetchSongs()
      .then((data) => {
        if (!cancelled) setSongs(data)
      })
      .catch(() => {
        if (!cancelled) setSongs([])
      })
    return () => { cancelled = true }
  }, [])

  if (!songs.length) return null

  return (
    <ul className="mt-5 space-y-3">
      {songs.map((song) => {
        const canPlay = Boolean(embedSrc(song.playback_url))
        const isPlaying = activeId === song.id
        return (
          <li key={song.id || song.slug || song.title} className="border-b border-white/8 pb-3 last:border-b-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-3">
                {song.image_url ? (
                  <img src={song.image_url} alt={song.title} className="h-12 w-12 shrink-0 rounded-xl object-cover" />
                ) : null}
                <span className="text-sm font-semibold text-white">{song.title}</span>
              </span>
              <span className="flex items-center gap-3">
                <span className="text-xs text-zinc-500">{formatSongLanguages(song.language, t, locale)}</span>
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