import { useTranslation } from 'next-i18next'

import { SONGS, songLanguageLabel } from '../lib/catalog'

export default function SongList() {
  const { t } = useTranslation('common')

  return (
    <ul className="mt-5 space-y-3">
      {SONGS.map((song) => (
        <li key={song.title} className="flex flex-wrap items-baseline justify-between gap-3 border-b border-white/8 pb-3 last:border-b-0">
          <span className="text-sm font-semibold text-white">{song.title}</span>
          <span className="text-xs text-zinc-500">{songLanguageLabel(t, song.language)}</span>
        </li>
      ))}
    </ul>
  )
}
