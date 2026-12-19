import { useState } from 'react'
import { useTranslation } from 'next-i18next'

import { categoryLabel } from '../lib/catalog'
import { embedSrc } from '../lib/embedUrl'
import { galleryHref, galleryImageSrc } from '../lib/mediaUrl'
import SiteEmbed from './SiteEmbed'

function MediaThumbnail({ src, title, badge, showPlay }) {
  return (
    <div className="relative aspect-[4/3] overflow-hidden bg-black">
      {src ? (
        <img
          src={src}
          alt={title}
          loading="lazy"
          className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
        />
      ) : (
        <div className="flex h-full w-full items-end bg-gradient-to-br from-zinc-900 via-zinc-950 to-black p-4">
          <div className="text-sm font-semibold text-white">{title}</div>
        </div>
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
      {showPlay ? (
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-black/55 text-white backdrop-blur">
            ▶
          </span>
        </span>
      ) : null}
      <span className="absolute left-4 top-4 rounded-full border border-white/10 bg-black/50 px-3 py-1 text-[11px] font-semibold text-zinc-100 backdrop-blur">
        {badge}
      </span>
    </div>
  )
}

export default function MediaGrid({ items = [] }) {
  const { t } = useTranslation('common')
  const [activeId, setActiveId] = useState(null)
  if (!items.length) return null

  return (
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {items.map((item) => {
        const src = galleryImageSrc(item)
        const href = galleryHref(item)
        const title = item.title || item.alt_text || item.caption || t('fallback.media')
        const badge = categoryLabel(t, item.media_type || 'media')
        const isStreamable = item.media_type === 'video' || item.media_type === 'audio'
        const canEmbed = isStreamable && embedSrc(item.url)
        const isPlaying = activeId === item.id

        if (canEmbed && isPlaying) {
          return (
            <article
              key={item.id}
              className="overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03]"
            >
              <SiteEmbed url={item.url} title={title} className="rounded-none border-0" />
              <div className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-2">
                    <LinkMeta title={title} caption={item.caption} />
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveId(null)}
                    className="shrink-0 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-zinc-200 hover:border-white/20"
                  >
                    {t('actions.closePlayer')}
                  </button>
                </div>
              </div>
            </article>
          )
        }

        if (canEmbed) {
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveId(item.id)}
              className="group overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] text-left transition hover:-translate-y-1 hover:border-red-500/30 hover:bg-white/[0.05]"
            >
              <MediaThumbnail src={src} title={title} badge={badge} showPlay />
              <div className="space-y-2 p-4">
                <LinkMeta title={title} caption={item.caption} />
              </div>
            </button>
          )
        }

        return (
          <a
            key={item.id}
            href={href}
            target="_blank"
            rel="noreferrer"
            className="group overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] transition hover:-translate-y-1 hover:border-red-500/30 hover:bg-white/[0.05]"
          >
            <MediaThumbnail src={src} title={title} badge={badge} showPlay={isStreamable} />
            <div className="space-y-2 p-4">
              <LinkMeta title={title} caption={item.caption} />
            </div>
          </a>
        )
      })}
    </div>
  )
}

function LinkMeta({ title, caption }) {
  return (
    <>
      <div className="text-sm font-semibold text-white">{title}</div>
      {caption ? <p className="text-sm leading-6 text-zinc-400">{caption}</p> : null}
    </>
  )
}