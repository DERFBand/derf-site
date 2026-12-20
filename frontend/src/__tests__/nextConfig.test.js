const config = require('../../next.config.js')

describe('next.config redirects', () => {
  it('leaves English prefix redirects out of next.config so / does not loop', () => {
    expect(config.redirects).toBeUndefined()
  })
})

describe('next.config rewrites', () => {
  it('proxies uploaded file paths but not the bare gallery URL', async () => {
    const rules = await config.rewrites()
    expect(rules).toEqual([
      {
        source: '/api/:path*',
        destination: expect.stringMatching(/\/api\/:path\*$/),
      },
      {
        source: '/media/:path+',
        destination: expect.stringMatching(/\/media\/:path\+$/),
      },
    ])
    expect(rules.some((rule) => rule.source === '/media/:path*')).toBe(false)
  })
})