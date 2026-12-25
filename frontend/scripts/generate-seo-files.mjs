import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  CATALOG_DIR,
  SITE_ORIGIN,
  SITE_LOCALES,
  absoluteLocalizedUrl,
  catalogRecordPaths,
  localizedPath,
  readJson,
} from './catalog-urls.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PUBLIC_DIR = path.resolve(__dirname, '../public')

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function buildSitemapXml(events, songs) {
  const paths = catalogRecordPaths()
  const urls = []
  for (const locale of SITE_LOCALES) {
    for (const pagePath of paths) {
      urls.push(`  <url><loc>${escapeXml(absoluteLocalizedUrl(pagePath, locale))}</loc></url>`)
    }
  }
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n')
}

function buildRobotsTxt() {
  return ['User-agent: *', 'Allow: /', `Sitemap: ${SITE_ORIGIN}/sitemap.xml`, ''].join('\n')
}

function main() {
  const events = readJson('events.json')
  const songs = readJson('songs.json')
  fs.mkdirSync(PUBLIC_DIR, { recursive: true })
  fs.writeFileSync(path.join(PUBLIC_DIR, 'robots.txt'), buildRobotsTxt())
  fs.writeFileSync(path.join(PUBLIC_DIR, 'sitemap.xml'), buildSitemapXml(events, songs))
  const logicalPaths = catalogRecordPaths().length
  console.log(`Wrote robots.txt and sitemap.xml (${logicalPaths} logical paths × ${SITE_LOCALES.length} locales).`)
}

main()