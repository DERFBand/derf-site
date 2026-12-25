import fs from 'fs'
import path from 'path'

import { catalogLang, DEFAULT_LOCALE, SITE_LOCALES } from './locale'

const CATALOG_DIR = path.join(process.cwd(), '..', 'backend', 'catalog')

function readCatalog(name) {
  return JSON.parse(fs.readFileSync(path.join(CATALOG_DIR, name), 'utf8'))
}

function localeParams(params) {
  return SITE_LOCALES.map((locale) => ({ params, locale }))
}

export function songSlugsFromCatalog() {
  const songs = readCatalog('songs.json')
  return songs
    .map((song) => String(song?.slug || '').trim().toLowerCase())
    .filter(Boolean)
}

export function showIdsFromCatalog() {
  const events = readCatalog('events.json')
  return events
    .map((event) => event?.id)
    .filter((id) => id != null && /^\d+$/.test(String(id)))
    .map((id) => String(id))
}

export function forumThreadIdsFromCatalog() {
  const file = path.join(CATALOG_DIR, 'forum_thread_ids.json')
  if (!fs.existsSync(file)) return []
  const rows = JSON.parse(fs.readFileSync(file, 'utf8'))
  if (!Array.isArray(rows)) return []
  return rows.map((value) => String(value)).filter((id) => /^\d+$/.test(id))
}

export function staticPathsForSlugs(slugs) {
  return {
    paths: slugs.flatMap((slug) => localeParams({ slug })),
    fallback: false,
  }
}

export function staticPathsForIds(ids, paramName = 'id') {
  const normalized = (ids || []).filter(Boolean)
  if (!normalized.length) {
    return { paths: [], fallback: 'blocking' }
  }
  return {
    paths: normalized.flatMap((id) => localeParams({ [paramName]: id })),
    fallback: false,
  }
}

export async function translationsOnlyStaticProps(locale) {
  const { serverSideTranslations } = await import('next-i18next/serverSideTranslations')
  return {
    props: {
      ...(await serverSideTranslations(locale || 'en-GB', ['common'])),
    },
  }
}

export async function buildCatalogPageProps(locale, loadPayload, emptyPayload) {
  const { buildCatalogStaticResult } = await import('./contentServer')
  const pageLocale = locale || DEFAULT_LOCALE
  const lang = catalogLang(pageLocale)
  const { serverSideTranslations } = await import('next-i18next/serverSideTranslations')
  const translations = await serverSideTranslations(pageLocale, ['common'])
  try {
    const payload = await loadPayload(lang)
    return buildCatalogStaticResult(translations, lang, payload)
  } catch (error) {
    if (process.env.NODE_ENV === 'production') {
      console.error(`[catalog] getStaticProps failed for locale=${pageLocale}:`, error)
    }
    return buildCatalogStaticResult(
      translations,
      lang,
      { ...emptyPayload, catalogFailed: true },
      true,
    )
  }
}