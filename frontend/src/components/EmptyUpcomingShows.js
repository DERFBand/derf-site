import Link from 'next/link'
import { useTranslation } from 'next-i18next'

import { siteLinkByKey } from '../lib/siteLinks'

const linkClass =
  'font-semibold text-zinc-200 underline decoration-white/25 underline-offset-4 transition hover:text-white hover:decoration-white/40'

export default function EmptyUpcomingShows({
  siteLinks = [],
  featuredPastEvent = null,
  headingTag: Heading = 'h2',
  compact = false,
}) {
  const { t } = useTranslation('common')
  const vk = siteLinkByKey(siteLinks, 'vk')
  const telegram = siteLinkByKey(siteLinks, 'telegram')

  const headingClass = compact
    ? 'text-2xl font-semibold text-white'
    : 'text-lg font-semibold text-white'

  return (
    <article
      className={
        compact
          ? 'rounded-3xl border border-white/10 bg-black/45 p-5 backdrop-blur-xl'
          : 'rounded-2xl border border-white/8 bg-black/20 p-5'
      }
    >
      {!compact ? (
        <div className="text-xs text-zinc-500">{t('sections.upcomingShows')}</div>
      ) : (
        <div className="text-xs text-zinc-500">{t('sections.nextShow')}</div>
      )}
      <Heading className={`mt-3 ${headingClass}`}>{t('emptyUpcoming.heading')}</Heading>
      <p className="mt-3 text-sm leading-6 text-zinc-400">
        {t('emptyUpcoming.leadBeforeVk')}{' '}
        {vk?.url ? (
          <a href={vk.url} target="_blank" rel="noreferrer" className={linkClass}>
            {vk.label || 'VK'}
          </a>
        ) : (
          'VK'
        )}{' '}
        {t('emptyUpcoming.leadBetween')}{' '}
        {telegram?.url ? (
          <a href={telegram.url} target="_blank" rel="noreferrer" className={linkClass}>
            {telegram.label || 'Telegram'}
          </a>
        ) : (
          'Telegram'
        )}
        {t('emptyUpcoming.leadAfter')}
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Link
          href="/shows#past-shows"
          className="inline-flex rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-zinc-100 transition hover:border-amber-400/40 hover:bg-amber-400/10"
        >
          {t('emptyUpcoming.pastCta')}
        </Link>
        {featuredPastEvent?.id && featuredPastEvent?.title ? (
          <Link
            href={`/shows/${featuredPastEvent.id}`}
            className="inline-flex rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-zinc-100 transition hover:border-white/20 hover:bg-white/10"
          >
            {t('emptyUpcoming.featuredPast', { title: featuredPastEvent.title })}
          </Link>
        ) : null}
      </div>
    </article>
  )
}
