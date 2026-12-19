import fs from 'fs'
import path from 'path'

const sourceRoot = path.join(__dirname, '..')

function collectSourceFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name)
    if (entry.isDirectory()) {
      return entry.name === '__tests__' ? [] : collectSourceFiles(fullPath)
    }
    return entry.name.endsWith('.js') ? [fullPath] : []
  })
}

describe('interface copy presentation', () => {
  it('does not force translated labels or formatted dates through uppercase tracking', () => {
    collectSourceFiles(sourceRoot).forEach((filePath) => {
      expect(fs.readFileSync(filePath, 'utf8')).not.toMatch(/uppercase/)
    })
  })
})
