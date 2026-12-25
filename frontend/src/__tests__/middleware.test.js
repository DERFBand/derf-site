/**
 * @jest-environment node
 */

import fs from 'fs'
import path from 'path'

const REDIRECT_SNIPPET = path.resolve(
  __dirname,
  '../../../deploy/derf-tls-en-gb-redirect.conf',
)

describe('English locale redirect on nginx', () => {
  it('documents the /en-GB redirect that replaced Next middleware', () => {
    const text = fs.readFileSync(REDIRECT_SNIPPET, 'utf8')
    expect(text).toContain('en-gb')
    expect(text).toContain('derfband.com')
  })
})