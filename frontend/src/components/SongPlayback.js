import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'next-i18next'

import { playsVideoOnSite } from '../lib/embedUrl'
import SiteEmbed from './SiteEmbed'
import SongStill from './SongStill'

export default function SongPlayback({ imageUrl, playbackUrl, title }) {
  const { t } = useTranslation('common')
  const playerRef = useRef(null)
  const [playing, setPlaying] = useState(false)
  const playsVideo = playsVideoOnSite(playbackUrl)
  const showPoster = Boolean(imageUrl) && playsVideo && !playing
  const showPlayer = playsVideo && (playing || !imageUrl)

  useEffect(() => {
    if (playing) playerRef.current?.play()
  }, [playing])

  if (showPoster) {
    return (
      <button
        type="button"
        onClick={() => setPlaying(true)}
        aria-label={t('actions.play')}
        className="relative block w-full text-left"
      >
        <SongStill src={imageUrl} alt={title} />
        <span className="absolute bottom-4 left-4 rounded-full border border-white/10 bg-black/70 px-4 py-2 text-sm font-semibold text-zinc-100">
          {t('actions.play')}
        </span>
      </button>
    )
  }

  if (showPlayer) {
    return <SiteEmbed ref={playerRef} url={playbackUrl} title={title} />
  }

  if (imageUrl) return <SongStill src={imageUrl} alt={title} />

  return null
}
