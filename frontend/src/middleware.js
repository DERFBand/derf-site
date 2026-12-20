import { NextResponse } from 'next/server'

import { unprefixedDefaultLocalePath } from './lib/locale'

/**
 * Send `/en-GB` and `/en-GB/...` to the unprefixed English URL.
 *
 * `request.url` is the original path only when `skipMiddlewareUrlNormalize`
 * is set. `request.nextUrl.pathname` has already dropped the locale prefix,
 * so `/` and `/en-GB` would otherwise look the same.
 *
 * The Location host comes from the incoming Host header. Next.js builds
 * `request.url` from the local bind address, which is not the public site.
 *
 * @param {import('next/server').NextRequest} request Incoming request.
 * @returns {import('next/server').NextResponse} Redirect or continuation.
 */
export function middleware(request) {
  const incoming = new URL(request.url)
  const pathname = unprefixedDefaultLocalePath(incoming.pathname)
  if (pathname == null) return NextResponse.next()

  const host = request.headers.get('host')
  const proto = request.headers.get('x-forwarded-proto') || incoming.protocol.replace(':', '')
  const destination = new URL(`${pathname}${incoming.search}`, `${proto}://${host}`)
  return NextResponse.redirect(destination, 308)
}
