import Head from 'next/head'
import { useRouter } from 'next/router'

import SocialMeta from './SocialMeta'
import { DEFAULT_LOCALE } from '../lib/locale'

/**
 * Document title plus social preview tags for a public page.
 *
 * @param {{ title: string, description?: string, image?: string, path?: string, locale?: string, defaultLocale?: string }} props
 */
function PageHeadContent({
  title,
  description,
  image,
  canonicalPath,
  locale,
  defaultLocale,
  robots,
}) {
  return (
    <>
      <Head>
        <title>{title}</title>
        {robots ? <meta name="robots" content={robots} /> : null}
      </Head>
      <SocialMeta
        title={title}
        description={description}
        image={image}
        path={canonicalPath}
        locale={locale}
        defaultLocale={defaultLocale}
      />
    </>
  )
}

function PageHeadWithRouter(props) {
  const router = useRouter()
  const locale = props.locale || router.locale || DEFAULT_LOCALE
  const defaultLocale = props.defaultLocale || router.defaultLocale || DEFAULT_LOCALE
  const canonicalPath = props.path ?? router.asPath?.split('?')[0]?.split('#')[0] ?? '/'
  return (
    <PageHeadContent
      {...props}
      locale={locale}
      defaultLocale={defaultLocale}
      canonicalPath={canonicalPath}
    />
  )
}

export default function PageHead(props) {
  if (props.locale != null && props.path != null) {
    return (
      <PageHeadContent
        {...props}
        locale={props.locale}
        defaultLocale={props.defaultLocale || DEFAULT_LOCALE}
        canonicalPath={props.path}
      />
    )
  }
  return <PageHeadWithRouter {...props} />
}