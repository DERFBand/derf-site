import Head from 'next/head'

import { useSiteSettings } from '../context/SiteSettingsContext'
import { DEFAULT_LOCALE } from '../lib/locale'
import { absoluteSiteUrl, openGraphLocale, socialImageUrl } from '../lib/socialMeta'

/**
 * Open Graph and Twitter Card meta tags for a public page.
 *
 * Tags are direct children of Head so the client head manager can keep them
 * after hydration. The document canonical link stays in the app shell.
 *
 * @param {{ title: string, description?: string, image?: string, path: string, locale: string, defaultLocale?: string }} props
 */
export default function SocialMeta({
  title,
  description,
  image,
  path,
  locale,
  defaultLocale = DEFAULT_LOCALE,
}) {
  const { siteName, siteDescription } = useSiteSettings()
  const canonicalUrl = absoluteSiteUrl(path, locale, defaultLocale)
  const metaDescription = description || siteDescription
  const imageUrl = socialImageUrl(image)
  const ogLocale = openGraphLocale(locale)

  return (
    <Head>
      <meta name="description" content={metaDescription} />
      <meta property="og:type" content="website" />
      <meta property="og:site_name" content={siteName} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={metaDescription} />
      <meta property="og:url" content={canonicalUrl} />
      <meta property="og:locale" content={ogLocale} />
      <meta property="og:image" content={imageUrl} />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={metaDescription} />
      <meta name="twitter:image" content={imageUrl} />
    </Head>
  )
}
