/**
 * @jest-environment node
 */

import { middleware } from '../middleware'

function requestFor(path, headers = {}) {
  const url = new URL(path, 'http://127.0.0.1:3000')
  // Next.js strips the locale prefix from nextUrl before middleware runs.
  const strippedPath = url.pathname.replace(/^\/(de|en-GB|ru|fr)(?=\/|$)/i, '') || '/'
  return {
    url: url.toString(),
    nextUrl: { pathname: strippedPath },
    headers: new Headers({
      host: 'derfband.com',
      'x-forwarded-proto': 'https',
      ...headers,
    }),
  }
}

describe('default locale prefix redirects', () => {
  it('permanently redirects explicit English prefixes to the bare URL on the same host', () => {
    const home = middleware(requestFor('/en-GB'))
    expect(home.status).toBe(308)
    expect(home.headers.get('location')).toBe('https://derfband.com/')

    const music = middleware(requestFor('/en-GB/music?from=nav'))
    expect(music.status).toBe(308)
    expect(music.headers.get('location')).toBe('https://derfband.com/music?from=nav')

    const trailing = middleware(requestFor('/en-GB/'))
    expect(trailing.headers.get('location')).toBe('https://derfband.com/')

    const mixedCase = middleware(requestFor('/en-gb/media'))
    expect(mixedCase.headers.get('location')).toBe('https://derfband.com/media')

    const local = middleware(requestFor('/en-GB/press', { 'x-forwarded-proto': '' }))
    expect(local.headers.get('location')).toBe('http://derfband.com/press')

    const proxied = middleware(requestFor('/en-GB/shows', { 'x-forwarded-proto': 'https,http' }))
    expect(proxied.headers.get('location')).toBe('https://derfband.com/shows')
  })

  it('leaves the bare English URL and prefixed locales unchanged', () => {
    expect(middleware(requestFor('/')).status).toBe(200)
    expect(middleware(requestFor('/')).headers.get('location')).toBeNull()
    expect(middleware(requestFor('/music')).headers.get('location')).toBeNull()
    expect(middleware(requestFor('/ru/music')).headers.get('location')).toBeNull()
    expect(middleware(requestFor('/de')).headers.get('location')).toBeNull()
  })
})
