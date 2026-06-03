import assert from 'node:assert/strict'
import test from 'node:test'
import { filterFiles, parseFileTags } from '../src/files/index.js'

test('filterFiles performs case-insensitive substring matching', () => {
  assert.deepEqual(filterFiles(['src/App.tsx', 'README.md'], 'app'), ['src/App.tsx'])
})

test('parseFileTags supports bracket and raw file tags', () => {
  const files = parseFileTags('请看 @[src/app.ts] 和 @package.json。')

  assert.equal(files.includes('src/app.ts'), true)
  assert.equal(files.includes('package.json'), true)
})
