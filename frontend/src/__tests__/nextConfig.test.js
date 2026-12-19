const config = require('../../next.config.js')

describe('next.config rewrites', () => {
  it('proxies uploaded file paths but not the bare gallery URL', async () => {
    const rules = await config.rewrites()
    expect(rules).toEqual([
      {
        source: '/media/:path+',
        destination: expect.stringMatching(/\/media\/:path\+$/),
      },
    ])
    expect(rules.some((rule) => rule.source === '/media/:path*')).toBe(false)
  })
})