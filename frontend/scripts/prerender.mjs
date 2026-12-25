import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { CATALOG_DIR, listPublicUrlPaths } from './catalog-urls.mjs'
import {
  computeCatalogDigest,
  mirrorPath,
  planPrerenderPaths,
} from '../src/lib/prerenderPlan.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const FRONTEND_ROOT = path.resolve(__dirname, '..')
const DEFAULT_OUT = path.join(FRONTEND_ROOT, 'prerender')
const DEFAULT_BASE = process.env.PRERENDER_BASE_URL || 'http://127.0.0.1:4173'
const DEFAULT_PORT = Number(process.env.PRERENDER_PORT || 4173)
const READY_ATTR = 'data-prerender-ready'
const READY_TIMEOUT_MS = Number(process.env.PRERENDER_TIMEOUT_MS || 120000)
const STATE_FILE = '.prerender-state.json'

function parseArgs(argv) {
  const options = {
    out: DEFAULT_OUT,
    base: DEFAULT_BASE,
    serve: false,
    incremental: false,
    concurrency: Number(process.env.PRERENDER_CONCURRENCY || 2),
  }
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--out') options.out = path.resolve(argv[++index])
    else if (arg === '--base') options.base = argv[++index]
    else if (arg === '--serve') options.serve = true
    else if (arg === '--incremental') options.incremental = true
    else if (arg === '--concurrency') options.concurrency = Math.max(1, Number(argv[++index]) || 1)
  }
  return options
}

function readState(outDir) {
  const file = path.join(outDir, STATE_FILE)
  if (!fs.existsSync(file)) return null
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

function writeState(outDir, payload) {
  const file = path.join(outDir, STATE_FILE)
  fs.writeFileSync(file, `${JSON.stringify(payload, null, 0)}\n`)
}

function startNextServer(port) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      'npx',
      ['next', 'start', '-H', '127.0.0.1', '-p', String(port)],
      {
        cwd: FRONTEND_ROOT,
        stdio: 'inherit',
        env: { ...process.env, NODE_ENV: 'production' },
      },
    )
    child.on('error', reject)
    setTimeout(() => resolve(child), 4000)
  })
}

async function loadPlaywright() {
  try {
    const mod = await import('playwright')
    return mod.chromium
  } catch {
    throw new Error('playwright is required. Run: npm install -D playwright && npx playwright install chromium')
  }
}

function urlForPath(base, urlPath) {
  const trimmed = urlPath === '/' ? '' : urlPath
  return `${base.replace(/\/$/, '')}${trimmed || '/'}`
}

function homeLangForUrlPath(urlPath) {
  const normalized = urlPath === '' ? '/' : urlPath.replace(/\/$/, '') || '/'
  if (normalized === '/') return 'en'
  const match = normalized.match(/^\/(ru|de|fr)$/)
  if (match) return match[1]
  return null
}

function isHomeUrlPath(urlPath) {
  return homeLangForUrlPath(urlPath) !== null
}

async function fetchHomeNextEventTitle(apiBase, lang) {
  if (!apiBase) return ''
  const query = lang === 'en' ? 'en' : lang
  try {
    const response = await fetch(
      `${apiBase.replace(/\/$/, '')}/api/v1/content/home?lang=${encodeURIComponent(query)}`,
      { headers: { Accept: 'application/json' } },
    )
    if (!response.ok) return ''
    const payload = await response.json()
    return payload?.next_event?.title || ''
  } catch {
    return ''
  }
}

async function waitForHomeUpcomingInPage(page, urlPath, apiBase) {
  if (!isHomeUrlPath(urlPath)) return
  const lang = homeLangForUrlPath(urlPath)
  const nextTitle = await fetchHomeNextEventTitle(apiBase, lang)
  if (!nextTitle) return
  try {
    await page.waitForSelector('[data-prerender-upcoming="true"]', { timeout: READY_TIMEOUT_MS })
    await page.waitForFunction(
      (title) => typeof title === 'string' && title.length > 0 && document.body.innerText.includes(title),
      nextTitle,
      { timeout: READY_TIMEOUT_MS },
    )
  } catch (error) {
    console.warn(
      `prerender ${urlPath}: expected upcoming gig "${nextTitle}" in the snapshot (${error.name || error}).`,
    )
  }
}

async function prerenderUrl(browser, base, outDir, urlPath, apiBase) {
  const page = await browser.newPage()
  try {
    await page.goto(urlForPath(base, urlPath), { waitUntil: 'networkidle', timeout: READY_TIMEOUT_MS })
    await page.waitForSelector(`html[${READY_ATTR}="true"]`, { timeout: READY_TIMEOUT_MS })
    await waitForHomeUpcomingInPage(page, urlPath, apiBase)
    const html = await page.content()
    const target = path.join(outDir, mirrorPath(urlPath))
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, html)
    console.log(`prerender ${urlPath} -> ${target}`)
  } finally {
    await page.close()
  }
}

async function pathsFromApi(apiBase, pathname, toPath) {
  if (!apiBase) return []
  try {
    const response = await fetch(`${apiBase.replace(/\/$/, '')}${pathname}`, {
      headers: { Accept: 'application/json' },
    })
    if (!response.ok) return []
    const rows = await response.json()
    if (!Array.isArray(rows)) return []
    return rows.map(toPath).filter(Boolean)
  } catch {
    return []
  }
}

async function forumPathsFromApi(apiBase) {
  return pathsFromApi(apiBase, '/api/v1/forum/threads', (thread) => `/forum/${thread.id}`)
}

async function showPathsFromApi(apiBase) {
  return pathsFromApi(apiBase, '/api/v1/events?lang=en', (event) => {
    const id = event?.id
    if (id == null || !/^\d+$/.test(String(id))) return null
    return `/shows/${id}`
  })
}

async function runPool(items, concurrency, worker) {
  let nextIndex = 0
  const runners = Array.from({ length: concurrency }, async () => {
    while (nextIndex < items.length) {
      const current = nextIndex
      nextIndex += 1
      await worker(items[current])
    }
  })
  await Promise.all(runners)
}

async function main() {
  const options = parseArgs(process.argv.slice(2))
  const buildIdFile = path.join(FRONTEND_ROOT, '.next', 'BUILD_ID')
  if (!fs.existsSync(buildIdFile)) {
    throw new Error('Missing .next build. Run npm run build first.')
  }
  const buildId = fs.readFileSync(buildIdFile, 'utf8').trim()
  fs.mkdirSync(options.out, { recursive: true })

  let server
  let base = options.base
  if (options.serve) {
    server = await startNextServer(DEFAULT_PORT)
    base = `http://127.0.0.1:${DEFAULT_PORT}`
  }

  const chromium = await loadPlaywright()
  const browser = await chromium.launch({ headless: true })
  const apiBase = process.env.PRERENDER_API_URL
  const extraDetailPaths = [
    ...(await showPathsFromApi(apiBase)),
    ...(await forumPathsFromApi(apiBase)),
  ]
  const allPaths = listPublicUrlPaths(extraDetailPaths)
  const catalogDigest = computeCatalogDigest(CATALOG_DIR)
  const state = readState(options.out)
  const paths = planPrerenderPaths(allPaths, {
    buildId,
    catalogDigest,
    incremental: options.incremental,
    outDir: options.out,
    state,
  })
  console.log(
    `Prerender plan: ${paths.length}/${allPaths.length} URLs (incremental=${options.incremental}, concurrency=${options.concurrency})`,
  )

  let failures = 0
  try {
    await runPool(paths, options.concurrency, async (urlPath) => {
      try {
        await prerenderUrl(browser, base, options.out, urlPath, apiBase)
      } catch (error) {
        failures += 1
        console.error(`prerender ${urlPath} failed:`, error)
      }
    })
  } finally {
    await browser.close()
    if (server) server.kill('SIGTERM')
  }

  if (failures === 0) {
    writeState(options.out, {
      buildId,
      catalogDigest,
      renderedAt: new Date().toISOString(),
      urlCount: allPaths.length,
    })
  }
  console.log(`Prerendered ${paths.length - failures}/${paths.length} planned URLs into ${options.out}`)
  if (failures > 0) {
    process.exitCode = 1
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})