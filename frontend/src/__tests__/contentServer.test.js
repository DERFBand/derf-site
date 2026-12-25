import { API_BASE_URL } from '../lib/api'
import { buildCatalogStaticResult, CATALOG_REVALIDATE_SECONDS, loadReleases } from '../lib/contentServer'

describe('contentServer', () => {
  const originalFetch = global.fetch

  afterEach(() => {
    global.fetch = originalFetch
  })

  it('requests catalogue JSON from the public API base URL', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ id: 1, title: 'Save Your Life' }],
    })
    const releases = await loadReleases('en')
    expect(global.fetch).toHaveBeenCalledWith(
      expect.objectContaining({
        href: `${API_BASE_URL}/api/v1/content/releases?lang=en`,
      }),
      expect.any(Object),
    )
    expect(releases[0].title).toBe('Save Your Life')
  })

  it('uses CATALOG_API_BASE_URL for server-side catalogue loads when set', async () => {
  const previous = process.env.CATALOG_API_BASE_URL
  process.env.CATALOG_API_BASE_URL = 'http://127.0.0.1:8000'
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => [],
  })
  await loadReleases('ru')
  expect(global.fetch).toHaveBeenCalledWith(
    expect.objectContaining({
      href: 'http://127.0.0.1:8000/api/v1/content/releases?lang=ru',
    }),
    expect.any(Object),
  )
  if (previous === undefined) delete process.env.CATALOG_API_BASE_URL
  else process.env.CATALOG_API_BASE_URL = previous
  })

  it('builds static page results with a revalidate interval', () => {
    const result = buildCatalogStaticResult({ _nextI18Next: {} }, 'en', { initialReleases: [] })
    expect(result.revalidate).toBe(CATALOG_REVALIDATE_SECONDS)
    expect(result.props.catalogLang).toBe('en')
  })

  it('loads catalogue rows from backend/catalog when the API request fails', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('connection refused'))
    const releases = await loadReleases('en')
    expect(releases.length).toBeGreaterThan(0)
    expect(releases[0].title).toBeTruthy()
  })
})