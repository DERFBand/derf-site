import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/router'
import { useTranslation } from 'next-i18next'

import { fetchSiteSettings } from '../lib/contentApi'
import { catalogLang, DEFAULT_LOCALE } from '../lib/locale'

const SiteSettingsContext = createContext({ values: {}, siteName: 'D.E.R.F.' })

export function SiteSettingsProvider({ children }) {
  const router = useRouter()
  const { t } = useTranslation('common')
  const [values, setValues] = useState({})
  const lang = catalogLang(router.locale || DEFAULT_LOCALE)

  useEffect(() => {
    if (!router.isReady) return
    let cancelled = false
    fetchSiteSettings(lang)
      .then((data) => {
        if (!cancelled) setValues(data)
      })
      .catch((error) => console.error(error))
    return () => { cancelled = true }
  }, [lang, router.isReady])

  const contextValue = useMemo(() => ({
    values,
    siteName: values.site_name || 'D.E.R.F.',
    siteTitleSuffix: values.site_title_suffix || t('meta.suffix'),
    siteDescription: values.site_description || t('meta.description'),
  }), [values, t])

  return <SiteSettingsContext.Provider value={contextValue}>{children}</SiteSettingsContext.Provider>
}

export function useSiteSettings() {
  return useContext(SiteSettingsContext)
}
