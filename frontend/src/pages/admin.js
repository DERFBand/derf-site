import Head from 'next/head'
import Link from 'next/link'
import { useTranslation } from 'next-i18next'
import { useCallback, useState } from 'react'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'
import { useRouter } from 'next/router'

import AdminCatalogPanel from '../components/admin/AdminCatalogPanel'
import AdminPhotosPanel from '../components/admin/AdminPhotosPanel'
import AdminUsersPanel from '../components/admin/AdminUsersPanel'
import { useAuth } from '../context/AuthContext'
import { useSiteSettings } from '../context/SiteSettingsContext'
import { catalogLang, DEFAULT_LOCALE } from '../lib/locale'
import { buildPageTitle } from '../lib/pageTitle'

const TABS = ['photos', 'catalog', 'users']

export default function Admin() {
  const router = useRouter()
  const { t } = useTranslation('common')
  const { siteName } = useSiteSettings()
  const { user, loading: authLoading } = useAuth()
  const [failed, setFailed] = useState(false)
  const [notice, setNotice] = useState('')
  const lang = catalogLang(router.locale || DEFAULT_LOCALE)
  const isAdmin = Boolean(user?.is_superuser)
  const tabParam = typeof router.query.tab === 'string' ? router.query.tab : 'photos'
  const tab = TABS.includes(tabParam) ? tabParam : 'photos'

  const setTab = (next) => {
    router.replace({ pathname: '/admin', query: { tab: next } }, undefined, { shallow: true })
  }

  const onError = useCallback(() => setFailed(true), [])
  const onMessage = useCallback((message) => {
    setFailed(false)
    setNotice(message)
  }, [])

  return (
    <>
      <Head>
        <title>{buildPageTitle(t('pages.admin'), siteName)}</title>
        <meta name="robots" content="noindex" />
      </Head>

      <section className="mx-auto max-w-7xl px-4 py-12 md:px-6">
        <h1 className="font-heading text-5xl text-white md:text-6xl">{t('pages.admin')}</h1>
        {tab === 'photos' ? (
          <p className="mt-4 max-w-3xl text-sm leading-6 text-zinc-400">{t('admin.lead')}</p>
        ) : null}

        {authLoading ? <p className="mt-8 text-sm text-zinc-500">{t('status.loading')}</p> : null}
        {!authLoading && !user ? (
          <p className="mt-8 text-sm text-zinc-400">
            {t('admin.loginRequired')}{' '}
            <Link href="/login" className="text-zinc-200 underline decoration-white/20 underline-offset-4">{t('nav.login')}</Link>
          </p>
        ) : null}
        {!authLoading && user && !isAdmin ? <p className="mt-8 text-sm text-zinc-400">{t('admin.forbidden')}</p> : null}
        {failed ? <p className="mt-4 text-sm text-red-300">{t('status.failed')}</p> : null}
        {notice ? <p className="mt-4 text-sm text-emerald-300">{notice}</p> : null}

        {isAdmin ? (
          <>
            <nav className="mt-8 flex flex-wrap gap-2" aria-label={t('admin.tabsLabel')}>
              {TABS.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  className={`rounded-full px-4 py-2 text-sm font-semibold ${
                    tab === key
                      ? 'bg-gradient-to-r from-red-600 to-rose-700 text-white'
                      : 'border border-white/10 bg-white/5 text-zinc-200'
                  }`}
                >
                  {t(`admin.tab.${key}`)}
                </button>
              ))}
            </nav>

            {tab === 'photos' ? <AdminPhotosPanel lang={lang} onError={onError} /> : null}
            {tab === 'catalog' ? <AdminCatalogPanel onError={onError} onMessage={onMessage} /> : null}
            {tab === 'users' ? <AdminUsersPanel onError={onError} onMessage={onMessage} /> : null}
          </>
        ) : null}
      </section>
    </>
  )
}

export async function getStaticProps({ locale }) {
  return {
    props: {
      ...(await serverSideTranslations(locale || DEFAULT_LOCALE, ['common'])),
    },
  }
}