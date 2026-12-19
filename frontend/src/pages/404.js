import Head from 'next/head'
import { useTranslation } from 'next-i18next'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'

import { useSiteSettings } from '../context/SiteSettingsContext'
import { buildPageTitle } from '../lib/pageTitle'

export default function NotFound() {
  const { t } = useTranslation('common')
  const { siteName } = useSiteSettings()

  return (
    <>
      <Head>
        <title>{buildPageTitle('404', siteName)}</title>
      </Head>

      <section className="mx-auto max-w-7xl px-4 py-12 md:px-6">
        <h1 className="font-heading text-5xl text-white md:text-6xl">404</h1>
        <p className="mt-4 text-sm text-zinc-400">{t('empty.page')}</p>
      </section>
    </>
  )
}

export async function getStaticProps({ locale }) {
  return {
    props: {
      ...(await serverSideTranslations(locale || 'en', ['common'])),
    },
  }
}
