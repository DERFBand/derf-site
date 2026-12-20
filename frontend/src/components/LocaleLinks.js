import Link from 'next/link'
import { useRouter } from 'next/router'
import { useTranslation } from 'next-i18next'

import { LOCALE_ENDONYMS, SITE_LOCALES, stripLocalePrefix } from '../lib/locale'

function readCurrentPagePath(router) {
  if (typeof window === 'undefined' || !router.isReady) {
    return router.asPath || '/'
  }
  // Next.js can keep a previous query on asPath after the address bar is already clean.
  const pathname = stripLocalePrefix(window.location.pathname)
  return `${pathname}${window.location.search}${window.location.hash}`
}

export default function LocaleLinks() {
  const router = useRouter()
  const { t } = useTranslation('common')
  const currentLocale = router.locale
  const currentPagePath = readCurrentPagePath(router)

  return (
    <nav className="flex flex-wrap items-center gap-1" aria-label={t('locale.label')}>
      {SITE_LOCALES.map((locale) => {
        const current = locale === currentLocale
        return (
          <Link
            key={locale}
            href={currentPagePath}
            locale={locale}
            hrefLang={locale}
            aria-current={current ? 'true' : undefined}
            className={`rounded-full px-2.5 py-1.5 text-xs font-semibold transition ${
              current
                ? 'bg-white/10 text-white'
                : 'text-zinc-300 hover:bg-white/5 hover:text-white'
            }`}
          >
            {LOCALE_ENDONYMS[locale]}
          </Link>
        )
      })}
    </nav>
  )
}
