import { embedLayout, embedSrc } from '../lib/embedUrl'

export default function SiteEmbed({ url, title, className = '' }) {
  const src = embedSrc(url)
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
        src={src}
        title={title}
        className={frameClass}
        loading="lazy"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture"
        allowFullScreen
      />
    </div>
  )
}