import { useEffect, useState } from 'react'
import { useTranslation } from 'next-i18next'

import { formatSongLanguages } from '../lib/catalog'
import { fetchSongs } from '../lib/contentApi'
import { dateLocale, DEFAULT_LOCALE } from '../lib/locale'

export default function SongList() {
  const { t, i18n } = useTranslation('common')
  const locale = dateLocale(i18n.language || DEFAULT_LOCALE)
  const [songs, setSongs] = useState([])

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
      {songs.map((song) => (
        <li key={song.id || song.slug || song.title} className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 pb-3 last:border-b-0">
          <span className="flex min-w-0 items-center gap-3">
            {song.image_url ? (
              <img src={song.image_url} alt={song.title} className="h-12 w-12 shrink-0 rounded-xl object-cover" />
            ) : null}
            <span className="text-sm font-semibold text-white">{song.title}</span>
          </span>
          <span className="text-xs text-zinc-500">{formatSongLanguages(song.language, t, locale)}</span>
        </li>
      ))}
    </ul>
  )
}
