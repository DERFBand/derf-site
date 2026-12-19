import Head from 'next/head'
import { useRouter } from 'next/router'

import SocialMeta from './SocialMeta'
import { DEFAULT_LOCALE } from '../lib/locale'

/**
 * Document title plus social preview tags for a public page.
 *
 * @param {{ title: string, description?: string, image?: string, path?: string, locale?: string, defaultLocale?: string }} props
 */
export default function PageHead({
  title,
  description,
  image,
  path,
  locale: localeProp,
  defaultLocale: defaultLocaleProp,
  robots,
}) {
  const router = useRouter()
  const locale = localeProp || router.locale || DEFAULT_LOCALE
  const defaultLocale = defaultLocaleProp || router.defaultLocale || DEFAULT_LOCALE
  const canonicalPath = path ?? router.asPath?.split('?')[0]?.split('#')[0] ?? '/'

  return (
    <Head>
      <title>{title}</title>
      {robots ? <meta name="robots" content={robots} /> : null}
      <SocialMeta
        title={title}
        description={description}
        image={image}
        path={canonicalPath}
        locale={locale}
        defaultLocale={defaultLocale}
      />
    </Head>
  )
}