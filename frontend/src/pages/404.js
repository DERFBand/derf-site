import Head from 'next/head'
import Link from 'next/link'
import { useTranslation } from 'next-i18next'
import { useSiteSettings } from '../context/SiteSettingsContext'
import { buildPageTitle } from '../lib/pageTitle'

export default function NotFound() {
  const { t } = useTranslation('common')
  const { siteName } = useSiteSettings()

  return (
    <>
      <Head>
        <title>{buildPageTitle(t('pages.notFound'), siteName)}</title>
        <meta name="robots" content="noindex" />
      </Head>
      <section className="mx-auto max-w-3xl px-4 py-16 md:px-6">
        <h1 className="font-heading text-5xl text-white md:text-6xl">{t('pages.notFound')}</h1>
        <p className="mt-6">
          <Link href="/" className="text-sm font-semibold text-zinc-200 underline decoration-white/20 underline-offset-4 hover:text-white">
            {t('actions.home')}
          </Link>
        </p>
      </section>
    </>
  )
}

export async function getStaticProps({ locale }) {
  const { translationsOnlyStaticProps } = require('../lib/catalogStaticPaths.server')
  return translationsOnlyStaticProps(locale)
}
