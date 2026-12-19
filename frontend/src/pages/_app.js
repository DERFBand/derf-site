import Head from 'next/head'
import { useRouter } from 'next/router'
import { appWithTranslation } from 'next-i18next'
import nextI18NextConfig from '../../next-i18next.config'

import '../styles/globals.css'
import Analytics from '../components/Analytics'
import Header from '../components/Header'
import Footer from '../components/Footer'
import { AuthProvider } from '../context/AuthContext'
import { SiteSettingsProvider, useSiteSettings } from '../context/SiteSettingsContext'
import { absoluteLocalizedUrl, DEFAULT_LOCALE, SITE_LOCALES, localizedPath } from '../lib/locale'

function AppShell({ Component, pageProps }) {
  const router = useRouter()
  const { siteDescription } = useSiteSettings()
  const defaultLocale = router.defaultLocale || DEFAULT_LOCALE
  const locale = router.locale || defaultLocale

  return (
    <>
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#0b0b0b" />
        <meta name="description" content={siteDescription} />
        <link rel="canonical" href={absoluteLocalizedUrl(router.asPath, locale, defaultLocale)} />
        {SITE_LOCALES.map((locale) => (
          <link
            key={locale}
            rel="alternate"
            hrefLang={locale}
            href={localizedPath(router.asPath, locale, defaultLocale)}
          />
        ))}
        <link rel="alternate" hrefLang="x-default" href={localizedPath(router.asPath, defaultLocale, defaultLocale)} />
        <link rel="icon" href="/favicon.ico" />
        <link rel="icon" type="image/png" href="/favicon.png" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Inter:wght@300;400;500;600;700;800&display=swap" rel="stylesheet" />
      </Head>

      <div className="min-h-screen bg-[#0b0b0b] text-zinc-100">
        <Header />
        <main className="pt-[var(--header-height)]">
          <Component {...pageProps} />
        </main>
        <Footer />
      </div>
    </>
  )
}

function App({ Component, pageProps }) {
  return (
    <AuthProvider>
      <SiteSettingsProvider>
        <Analytics />
        <AppShell Component={Component} pageProps={pageProps} />
      </SiteSettingsProvider>
    </AuthProvider>
  )
}

export default appWithTranslation(App, nextI18NextConfig)
