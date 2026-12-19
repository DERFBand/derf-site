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

  it('builds static page results with a revalidate interval', () => {
    const result = buildCatalogStaticResult({ _nextI18Next: {} }, 'en', { initialReleases: [] })
    expect(result.revalidate).toBe(CATALOG_REVALIDATE_SECONDS)
    expect(result.props.catalogLang).toBe('en')
  })
})