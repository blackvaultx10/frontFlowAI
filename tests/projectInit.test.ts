import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { formatInitResult, initFrontWorkspace } from '../src/utils/projectInit.js'

test('initFrontWorkspace creates starter frontFlowAI files', () => {
  const dir = mkdtempSync(join(tmpdir(), 'frontflowai-init-'))
  const result = initFrontWorkspace(dir)

  assert.equal(existsSync(join(dir, '.front', 'settings.example.json')), true)
  assert.equal(existsSync(join(dir, '.front', 'rules', 'frontend-basic.md')), true)
  assert.equal(existsSync(join(dir, '.front', 'skills', 'frontend-implement', 'SKILL.md')), true)
  assert.equal(result.created.includes('.front/settings.example.json'), true)

  const settings = readFileSync(join(dir, '.front', 'settings.example.json'), 'utf8')
  assert.match(settings, /Kimi Code/)
  assert.doesNotMatch(settings, /鏇|鎺|瘑/)
})

test('formatInitResult renders created and skipped paths', () => {
  const output = formatInitResult({
    created: ['.front'],
    skipped: ['.front/settings.example.json'],
  })

  assert.match(output, /初始化结果/)
  assert.match(output, /创建：1/)
  assert.match(output, /已存在，跳过：1/)
})
