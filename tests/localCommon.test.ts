import assert from 'node:assert/strict'
import test from 'node:test'
import { assertInsideWorkspace, assertSafePath, truncateText } from '../src/tool/local/common.js'

test('assertInsideWorkspace allows paths inside the current workspace', () => {
  assert.equal(assertInsideWorkspace('src/app.ts').endsWith('src\\app.ts') || assertInsideWorkspace('src/app.ts').endsWith('src/app.ts'), true)
})

test('assertInsideWorkspace blocks parent traversal', () => {
  assert.throws(() => assertInsideWorkspace('../outside.txt'), /outside workspace/i)
})

test('assertSafePath blocks sensitive config files', () => {
  assert.throws(() => assertSafePath('.front/settings.json'), /Sensitive path is blocked/)
})

test('truncateText keeps short text and truncates long text', () => {
  assert.equal(truncateText('abc', 10), 'abc')
  assert.match(truncateText('abcdefghij', 4), /abcd/)
  assert.match(truncateText('abcdefghij', 4), /Output truncated/)
})
