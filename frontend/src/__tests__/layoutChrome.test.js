import fs from 'fs'
import path from 'path'

const frontendRoot = path.join(__dirname, '../..')

function readFrontend(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8')
}

describe('layout chrome', () => {
  it('offsets the page with the measured header height', () => {
    const app = readFrontend('src/pages/_app.js')
    const css = readFrontend('src/styles/globals.css')
    expect(app).toContain('pt-[var(--header-height)]')
    expect(app.includes('pt-[') && app.includes('92px')).toBe(false)
    expect(css).toContain('--header-height:')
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
})
