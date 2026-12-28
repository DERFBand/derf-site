import { useEffect, useState } from 'react'
import { useTranslation } from 'next-i18next'

import { catalogLang, DEFAULT_LOCALE } from './locale'

export function skipClientCatalogFetch(
  staticLang,
  lang,
  initiallyFailed = false,
  forceClientFetch = false,
) {
  if (forceClientFetch || initiallyFailed) return false
  return staticLang != null && lang === staticLang
}

export function useLocalizedCatalog({
  staticLang,
  initialValue,
  fetchValue,
  initiallyFailed = false,
  forceClientFetch = false,
}) {
  const { i18n } = useTranslation('common')
  const lang = catalogLang(i18n.language || DEFAULT_LOCALE)
  const clientOnly = staticLang == null || initiallyFailed
  const [value, setValue] = useState(initialValue)
  const [loading, setLoading] = useState(clientOnly)
  const [failed, setFailed] = useState(initiallyFailed)

  useEffect(() => {
    if (!skipClientCatalogFetch(staticLang, lang, initiallyFailed, forceClientFetch)) return undefined
    setValue(initialValue)
    setLoading(false)
    setFailed(Boolean(initiallyFailed))
    return undefined
  }, [lang, staticLang, initiallyFailed, forceClientFetch, initialValue])

  useEffect(() => {
    if (skipClientCatalogFetch(staticLang, lang, initiallyFailed, forceClientFetch)) return undefined
    let cancelled = false
    setLoading(true)
    setFailed(false)
    fetchValue(lang)
      .then((data) => {
        if (!cancelled) setValue(data)
      })
      .catch(() => {
        if (!cancelled) {
          setValue(Array.isArray(initialValue) ? [] : null)
          setFailed(true)
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [lang, staticLang, initiallyFailed, fetchValue])

  return { value, loading, failed, lang }
}