import fs from 'fs'
import path from 'path'
import zlib from 'zlib'

const frontendRoot = path.join(__dirname, '../..')

function readFrontend(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8')
}

const ROBOTS_NOINDEX = '<meta name="robots" content="noindex" />'

function expectPageNoindex(source) {
  if (source.includes('PageHead') && source.includes('robots="noindex"')) {
    expect(source).toContain('robots="noindex"')
    return
  }
  const heads = [...source.matchAll(/<Head>([\s\S]*?)<\/Head>/g)]
  const pageHeads = [...source.matchAll(/<PageHead\b[\s\S]*?\/>/g)]
  expect(heads.length + pageHeads.length).toBeGreaterThan(0)
  for (const [, body] of heads) {
    expect(body).toContain(ROBOTS_NOINDEX)
  }
  for (const [tag] of pageHeads) {
    expect(tag).toMatch(/\brobots=["']noindex["']/)
  }
}

function predictPaeth(left, up, upLeft) {
  const estimate = left + up - upLeft
  const leftDistance = Math.abs(estimate - left)
  const upDistance = Math.abs(estimate - up)
  const upLeftDistance = Math.abs(estimate - upLeft)
  if (leftDistance <= upDistance && leftDistance <= upLeftDistance) return left
  if (upDistance <= upLeftDistance) return up
  return upLeft
}

function readPngRgba(bytes) {
  const width = bytes.readUInt32BE(16)
  const height = bytes.readUInt32BE(20)
  const idat = []
  let offset = 8
  while (offset < bytes.length) {
    const length = bytes.readUInt32BE(offset)
    const type = bytes.subarray(offset + 4, offset + 8).toString('ascii')
    if (type === 'IDAT') idat.push(bytes.subarray(offset + 8, offset + 8 + length))
    offset += 12 + length
  }
  const inflated = zlib.inflateSync(Buffer.concat(idat))
  const stride = width * 4
  const pixels = Buffer.alloc(height * stride)
  let source = 0
  for (let y = 0; y < height; y += 1) {
    const filter = inflated[source]
    source += 1
    for (let x = 0; x < stride; x += 1) {
      const raw = inflated[source]
      source += 1
      const left = x >= 4 ? pixels[y * stride + x - 4] : 0
      const up = y > 0 ? pixels[(y - 1) * stride + x] : 0
      const upLeft = y > 0 && x >= 4 ? pixels[(y - 1) * stride + x - 4] : 0
      let value = raw
      if (filter === 1) value = (raw + left) & 255
      else if (filter === 2) value = (raw + up) & 255
      else if (filter === 3) value = (raw + Math.floor((left + up) / 2)) & 255
      else if (filter === 4) value = (raw + predictPaeth(left, up, upLeft)) & 255
      pixels[y * stride + x] = value
    }
  }
  return { width, height, pixels }
}

describe('layout chrome', () => {
  it('offsets the page with the measured header height', () => {
    const app = readFrontend('src/pages/_app.js')
    const css = readFrontend('src/styles/globals.css')
    const header = readFrontend('src/components/Header.js')
    const hero = readFrontend('src/components/Hero.js')
    expect(app).toContain('pt-[var(--header-height)]')
    expect(app.includes('pt-[') && app.includes('92px')).toBe(false)
    expect(css).toContain('--header-height:')
    expect(header).toContain('publishHeaderHeight')
    expect(header).toContain('h-12 w-auto')
    expect(header).not.toContain('h-20')
    expect(hero).toContain('min-h-[calc(100vh-var(--header-height))]')
    expect(hero).not.toContain('92px')
  })

  it('lets heading tracking utilities override the default heading spacing', () => {
    const css = readFrontend('src/styles/globals.css')
    expect(css).toMatch(/@layer components \{\s*\.font-heading \{ letter-spacing: 0\.08em; \}\s*\}/)
    expect(css.indexOf('@tailwind utilities')).toBeLessThan(css.indexOf('.font-heading'))
  })

  it('leaves the document title to the current page', () => {
    const app = readFrontend('src/pages/_app.js')
    expect(app).not.toContain('<title>')
    expect(app).not.toContain('siteTitleSuffix')
  })

  it('ships a favicon from the existing logo', () => {
    expect(fs.existsSync(path.join(frontendRoot, 'public/favicon.ico'))).toBe(true)
    expect(fs.existsSync(path.join(frontendRoot, 'public/favicon.png'))).toBe(true)
    const app = readFrontend('src/pages/_app.js')
    expect(app).toContain('href="/favicon.ico"')
  })

  it('ships a compact transparent header logo', () => {
    const logo = fs.readFileSync(path.join(frontendRoot, 'public/assets/logo.png'))
    expect(logo.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(true)
    expect(logo[24]).toBe(8)
    expect(logo[25]).toBe(6)
    expect(logo[28]).toBe(0)
    expect(logo.length).toBeLessThan(200000)
    const { width, height, pixels } = readPngRgba(logo)
    expect(width).toBeLessThan(1536)
    expect(height).toBeLessThan(1024)
    expect(pixels[3]).toBe(0)
    expect(pixels[(width - 1) * 4 + 3]).toBe(0)
    expect(pixels[((height - 1) * width) * 4 + 3]).toBe(0)
    expect(pixels[(height * width - 1) * 4 + 3]).toBe(0)
  })

  it('ships a page module for every primary nav route', () => {
    const header = readFrontend('src/components/Header.js')
    const navHrefs = [...header.matchAll(/href: '(\/[^']+)'/g)].map((match) => match[1])
    const loginHref = header.match(/href="(\/login)"/)?.[1]
    const routes = loginHref ? [...navHrefs, loginHref] : navHrefs
    for (const href of routes) {
      const pageFile = path.join(frontendRoot, 'src/pages', `${href.slice(1)}.js`)
      expect(fs.existsSync(pageFile)).toBe(true)
    }
  })

  it('marks community and operator pages as noindex', () => {
    const noindexPages = [
      'src/pages/404.js',
      'src/pages/admin.js',
      'src/pages/login.js',
      'src/pages/stats.js',
      'src/pages/forum.js',
      'src/pages/forum/[id].js',
      'src/pages/chat.js',
    ]
    for (const file of noindexPages) {
      expectPageNoindex(readFrontend(file))
    }
  })

  it('leaves public catalogue pages indexable', () => {
    const indexablePages = [
      'src/pages/index.js',
      'src/pages/music.js',
      'src/pages/music/[slug].js',
      'src/pages/shows.js',
      'src/pages/shows/[id].js',
      'src/pages/press.js',
      'src/pages/media.js',
    ]
    for (const file of indexablePages) {
      expect(readFrontend(file)).not.toContain(ROBOTS_NOINDEX)
    }
  })

  it('ships language alternates from the app shell for every public path', () => {
    const app = readFrontend('src/pages/_app.js')
    expect(app).toContain('rel="alternate"')
    expect(app).toContain('hrefLang={locale}')
    expect(app).toContain('hrefLang="x-default"')
    expect(app).toContain('absoluteLocalizedUrl(router.asPath, locale, defaultLocale)')
  })

  it('does not force translated labels or dates through uppercase tracking', () => {
    const files = [
      'src/pages/index.js',
      'src/pages/forum.js',
      'src/pages/forum/[id].js',
      'src/pages/chat.js',
      'src/pages/music.js',
      'src/pages/shows/[id].js',
      'src/pages/stats.js',
      'src/components/EventCard.js',
      'src/components/ForumPostCard.js',
    ]
    for (const file of files) {
      expect(readFrontend(file)).not.toMatch(/uppercase tracking/)
    }
  })
})
