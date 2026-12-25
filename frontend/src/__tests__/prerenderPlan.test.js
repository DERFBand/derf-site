/**
 * @jest-environment node
 */

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import {
  computeCatalogDigest,
  hubUrlPaths,
  planPrerenderPaths,
  snapshotExists,
} from '../../scripts/prerender-plan.mjs'

describe('prerender-plan', () => {
  it('skips detail URLs on incremental runs when the catalog digest is unchanged', () => {
    const all = ['/ru', '/ru/music/vampir', '/music/hideout']
    const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'derf-pre-'))
    const detailFile = path.join(outDir, 'ru/music/vampir/index.html')
    fs.mkdirSync(path.dirname(detailFile), { recursive: true })
    fs.writeFileSync(detailFile, '<html></html>')
    const digest = 'abc'
    const planned = planPrerenderPaths(all, {
      buildId: 'build-2',
      catalogDigest: digest,
      incremental: true,
      outDir,
      state: { buildId: 'build-1', catalogDigest: digest },
    })
    expect(planned).toContain('/ru')
    expect(planned).not.toContain('/ru/music/vampir')
    expect(planned).not.toContain('/music/hideout')
  })

  it('re-renders detail URLs when the catalog digest changes', () => {
    const all = ['/ru/music/vampir']
    const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'derf-pre-'))
    const planned = planPrerenderPaths(all, {
      buildId: 'b1',
      catalogDigest: 'new',
      incremental: true,
      outDir,
      state: { buildId: 'b1', catalogDigest: 'old' },
    })
    expect(planned).toEqual(['/ru/music/vampir'])
  })

  it('lists every locale hub path', () => {
    const hubs = hubUrlPaths()
    expect(hubs).toContain('/')
    expect(hubs).toContain('/ru')
    expect(hubs).toContain('/de/music')
  })

  it('hashes catalog JSON files deterministically', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'derf-cat-'))
    fs.writeFileSync(path.join(dir, 'songs.json'), '[]')
    fs.writeFileSync(path.join(dir, 'events.json'), '[]')
    const a = computeCatalogDigest(dir)
    const b = computeCatalogDigest(dir)
    expect(a).toBe(b)
    expect(snapshotExists(dir, '/nope')).toBe(false)
  })
})