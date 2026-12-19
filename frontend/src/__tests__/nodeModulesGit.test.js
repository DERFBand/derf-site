import { execFileSync } from 'child_process'
import fs from 'fs'
import path from 'path'

const repositoryRoot = path.resolve(__dirname, '../../..')

function runGit(args) {
  return execFileSync('git', args, {
    cwd: repositoryRoot,
    encoding: 'utf8',
  }).trim()
}

function readIgnoreLines(relativePath) {
  return fs
    .readFileSync(path.join(repositoryRoot, relativePath), 'utf8')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
}

describe('frontend installed tree', () => {
  it('keeps package-lock.json tracked and leaves node_modules out of git', () => {
    expect(readIgnoreLines('.gitignore')).toContain('frontend/node_modules/')
    expect(readIgnoreLines('frontend/.gitignore')).toContain('node_modules/')
    expect(runGit(['ls-files', '--', 'frontend/package-lock.json'])).toBe(
      'frontend/package-lock.json',
    )
    expect(runGit(['ls-files', '--', 'frontend/node_modules'])).toBe('')

    const ignored = runGit([
      'check-ignore',
      '-v',
      '--no-index',
      'frontend/node_modules',
      'frontend/package-lock.json',
    ])
    expect(ignored).toMatch(/frontend\/node_modules/)
    expect(ignored).not.toMatch(/package-lock\.json/)
  })
})
