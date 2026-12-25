import { useEffect, useState } from 'react'
import { useTranslation } from 'next-i18next'

import { catalogLang, DEFAULT_LOCALE } from './locale'

const clientCatalogCache = new Map()

export function skipClientCatalogFetch(staticLang, lang) {
  return staticLang != null && lang === staticLang
}

function cachedCatalogValue(cacheKey, lang) {
  if (!cacheKey) return undefined
  return clientCatalogCache.get(`${cacheKey}:${lang}`)
}

export function useLocalizedCatalog({
  staticLang,
  initialValue,
  fetchValue,
  initiallyFailed = false,
  cacheKey = null,
}) {
  const { i18n } = useTranslation('common')
  const lang = catalogLang(i18n.language || DEFAULT_LOCALE)
  const cached = cachedCatalogValue(cacheKey, lang)
  const seededValue = cached !== undefined ? cached : initialValue
  const clientOnly = staticLang == null && cached === undefined
  const [value, setValue] = useState(seededValue)
  const [loading, setLoading] = useState(clientOnly)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!skipClientCatalogFetch(staticLang, lang)) return undefined
    setValue(initialValue)
    setLoading(false)
    setFailed(Boolean(initiallyFailed))
    return undefined
  }, [lang, staticLang, initiallyFailed, initialValue])

  useEffect(() => {
    if (skipClientCatalogFetch(staticLang, lang)) return undefined
    let cancelled = false
    setLoading(true)
    setFailed(false)
    fetchValue(lang)
      .then((data) => {
        if (!cancelled) {
          if (cacheKey) clientCatalogCache.set(`${cacheKey}:${lang}`, data)
          setValue(data)
        }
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
  }, [lang, staticLang, initiallyFailed, fetchValue, cacheKey])

  return { value, loading, failed, lang }
}