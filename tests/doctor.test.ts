import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import test from 'node:test'
import { createDoctorReport, formatDoctorReport } from '../src/utils/doctor.js'

function createProject(): string {
  const dir = mkdtempSync(join(tmpdir(), 'frontflowai-doctor-'))
  mkdirSync(join(dir, '.front'), { recursive: true })
  mkdirSync(join(dir, 'node_modules'), { recursive: true })
  mkdirSync(join(dir, 'dist', 'docs'), { recursive: true })
  writeFileSync(join(dir, 'package.json'), '{}', 'utf8')
  writeFileSync(join(dir, 'tsconfig.json'), '{}', 'utf8')
  writeFileSync(join(dir, '.front', 'settings.example.json'), '{}', 'utf8')
  writeFileSync(join(dir, '.front', 'settings.json'), '{}', 'utf8')
  writeFileSync(join(dir, 'dist', 'app.js'), '', 'utf8')
  writeFileSync(join(dir, 'dist', 'docs', 'systemDoc.md'), '', 'utf8')
  return dir
}

test('createDoctorReport reports project checks and summary', () => {
  const report = createDoctorReport(createProject())

  assert.equal(report.checks.some((check) => check.name === 'Node.js'), true)
  assert.equal(report.checks.some((check) => check.name === '模型配置' && check.ok), true)
  assert.equal(report.checks.some((check) => check.name === 'RAG 状态'), true)
  assert.equal(report.checks.some((check) => check.name === 'MCP 配置'), true)
  assert.equal(report.summary.total, report.checks.length)
  assert.equal(report.summary.failed, report.checks.filter((check) => !check.ok).length)
})

test('formatDoctorReport renders readable diagnostic output', () => {
  const output = formatDoctorReport({
    checks: [
      {
        detail: 'ok',
        name: 'Node.js',
        ok: true,
      },
      {
        detail: 'missing',
        name: '模型配置',
        ok: false,
      },
    ],
    summary: {
      failed: 1,
      passed: 1,
      total: 2,
    },
  })

  assert.match(output, /frontFlowAI 诊断结果/)
  assert.match(output, /通过 Node.js/)
  assert.match(output, /失败 模型配置/)
  assert.match(output, /1\/2 通过/)
})
