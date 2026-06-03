import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { clearRagIndex, formatRagStatus, getRagFiles, getRagStatus } from '../src/utils/ragHandle.js'

test('getRagStatus lists current project documents', () => {
  const previousCwd = process.cwd()
  const dir = mkdtempSync(join(tmpdir(), 'frontflowai-rag-'))

  try {
    process.chdir(dir)
    mkdirSync(join(dir, '.front', 'doc'), { recursive: true })
    writeFileSync(join(dir, '.front', 'doc', 'guide.md'), '# Guide\n', 'utf8')
    writeFileSync(join(dir, '.front', 'doc', 'skip.png'), '', 'utf8')

    const files = getRagFiles('current')
    const status = getRagStatus()
    const output = formatRagStatus(status)

    assert.equal(files.length, 1)
    assert.equal(status.currentDocCount, 1)
    assert.match(output, /RAG 状态/)
    assert.match(output, /guide\.md/)
  } finally {
    process.chdir(previousCwd)
  }
})

test('clearRagIndex clears index directories and skips missing ones', () => {
  const previousCwd = process.cwd()
  const dir = mkdtempSync(join(tmpdir(), 'frontflowai-rag-clear-'))

  try {
    process.chdir(dir)
    mkdirSync(join(dir, '.front', 'lancedb-data'), { recursive: true })

    const output = clearRagIndex('current')

    assert.match(output, /RAG 索引清理结果/)
    assert.match(output, /current:/)
  } finally {
    process.chdir(previousCwd)
  }
})
