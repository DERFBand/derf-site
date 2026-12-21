import Link from 'next/link'
import { useRouter } from 'next/router'
import { useTranslation } from 'next-i18next'
import { useEffect, useState } from 'react'

import { useAuth } from '../context/AuthContext'
import { fetchSiteLinks } from '../lib/contentApi'
import { catalogLang, DEFAULT_LOCALE } from '../lib/locale'
import PlatformMark from './PlatformMark'

export default function Footer() {
  const router = useRouter()
  const { t } = useTranslation('common')
  const { user } = useAuth()
  const year = new Date().getFullYear()
  const lang = catalogLang(router.locale || DEFAULT_LOCALE)
  const [links, setLinks] = useState([])

  useEffect(() => {
    let cancelled = false
    fetchSiteLinks(lang)
      .then((data) => {
        if (!cancelled) setLinks(data)
      })
      .catch((error) => console.error(error))
    return () => { cancelled = true }
  }, [lang])

  return (
    <footer className="border-t border-white/10 bg-black/60 py-10">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 md:flex-row md:items-end md:justify-between md:px-6">
        <div className="max-w-xl space-y-3">
          <div className="font-heading text-4xl tracking-[0.22em] text-white">{t('brand')}</div>
          <p className="max-w-lg text-sm leading-6 text-zinc-400">{t('hero.body')}</p>
          <div className="text-xs text-zinc-500">
            {t('footer.copyright', { year, brand: t('brand') })}
          </div>
          {user?.is_superuser ? (
            <p className="text-xs leading-5 text-zinc-500">
              {t('footer.analytics')}{' '}
              <Link href="/stats" className="text-zinc-300 underline decoration-white/20 underline-offset-4">
                {t('footer.stats')}
              </Link>
              {' · '}
              <Link href="/admin" className="text-zinc-300 underline decoration-white/20 underline-offset-4">
                {t('nav.admin')}
              </Link>
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-3 text-sm">
          {links.map((link) => (
            <a key={link.id} className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-zinc-200 transition hover:border-white/20 hover:bg-white/10" href={link.url} target="_blank" rel="noreferrer">
              <PlatformMark name={link.key} />
              {link.label}
            </a>
          ))}
        </div>
      </div>
    </footer>
  )
}
