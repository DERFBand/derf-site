/**
 * @jest-environment node
 */

import { NextRequest } from 'next/server'

import { middleware } from '../middleware'

function requestFor(path, headers = {}) {
  return new NextRequest(`http://127.0.0.1:3000${path}`, {
    headers: {
      host: 'derfband.com',
      'x-forwarded-proto': 'https',
      ...headers,
    },
  })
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
  })

  it('leaves the bare English URL and prefixed locales unchanged', () => {
    expect(middleware(requestFor('/')).status).toBe(200)
    expect(middleware(requestFor('/')).headers.get('location')).toBeNull()
    expect(middleware(requestFor('/music')).headers.get('location')).toBeNull()
    expect(middleware(requestFor('/ru/music')).headers.get('location')).toBeNull()
    expect(middleware(requestFor('/de')).headers.get('location')).toBeNull()
  })
})
