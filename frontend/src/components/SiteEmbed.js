import { forwardRef, useImperativeHandle, useRef } from 'react'

import { embedLayout, embedSrc, siteAudioSrc } from '../lib/embedUrl'

const SiteEmbed = forwardRef(function SiteEmbed({ url, title, className = '' }, ref) {
  const audioSrc = siteAudioSrc(url)
  const audioRef = useRef(null)
  const iframeRef = useRef(null)
  const src = embedSrc(url)

  useImperativeHandle(ref, () => ({
    play() {
      if (audioRef.current) {
        const playback = audioRef.current.play()
        if (playback && typeof playback.catch === 'function') playback.catch(() => {})
        return
      }
      const autoplaySrc = embedSrc(url, { autoPlay: true })
      if (iframeRef.current && autoplaySrc) iframeRef.current.src = autoplaySrc
    },
  }))

  if (audioSrc) {
    return (
      <div className={`rounded-2xl border border-white/10 bg-black p-3 ${className}`}>
        <audio
          ref={audioRef}
          controls
          preload="metadata"
          src={audioSrc}
          aria-label={title}
          className="w-full"
        />
      </div>
    )
  }

  if (!src) return null

  const layout = embedLayout(url)
  const frameClass = layout === 'audio'
    ? 'h-[352px] w-full border-0'
    : 'aspect-video h-full w-full border-0'

  const shellClass = layout === 'audio'
    ? 'overflow-hidden rounded-2xl border border-white/10 bg-black'
    : 'aspect-video overflow-hidden rounded-2xl border border-white/10 bg-black'

  return (
    <div className={`${shellClass} ${className}`}>
      <iframe
        ref={iframeRef}
        src={src}
        title={title}
        className={frameClass}
        loading="lazy"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture"
        allowFullScreen
      />
    </div>
  )
})

export default SiteEmbed
