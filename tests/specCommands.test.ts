import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import test from 'node:test'
import { parseSpecCommand, planSpecCommand } from '../src/workflow/specCommands.js'

function createSpec(): string {
  const dir = mkdtempSync(join(tmpdir(), 'frontflowai-spec-'))
  const filePath = join(dir, 'spec.md')
  writeFileSync(filePath, ['# 客户管理', '## 1. 列表页', '展示客户列表。'].join('\n'), 'utf8')
  return filePath
}

test('parseSpecCommand parses requirement and updates workflow report', () => {
  const output = parseSpecCommand(createSpec())

  assert.match(output, /需求文档解析结果/)
  assert.match(output, /客户管理/)
  assert.match(output, /当前前端工作流状态/)
})

test('planSpecCommand renders an implementation checklist', () => {
  const output = planSpecCommand(createSpec())

  assert.match(output, /前端实现计划/)
  assert.match(output, /实现范围/)
  assert.match(output, /验证建议/)
})
