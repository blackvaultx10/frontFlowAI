import assert from 'node:assert/strict'
import test from 'node:test'
import { createEmptyWorkflowState, formatWorkflowState } from '../src/workflow/workflowState.js'

test('createEmptyWorkflowState returns a valid clarify state', () => {
  const state = createEmptyWorkflowState()

  assert.equal(state.phase, 'clarify')
  assert.deepEqual(state.requirementImages, [])
  assert.deepEqual(state.relatedFiles, [])
  assert.deepEqual(state.changedFiles, [])
  assert.deepEqual(state.consoleErrors, [])
  assert.match(state.updatedAt, /^\d{4}-\d{2}-\d{2}T/)
})

test('formatWorkflowState renders readable values', () => {
  const output = formatWorkflowState({
    ...createEmptyWorkflowState(),
    phase: 'verify',
    requirementFile: 'docs/spec.md',
    targetBlock: '列表页',
    browserUrl: 'http://localhost:3000',
    projectType: 'React 项目',
    requirementImages: [{ alt: '截图', rawPath: './a.png', absolutePath: 'D:/tmp/a.png' }],
    relatedFiles: ['src/pages/list.tsx'],
    changedFiles: ['src/pages/list.tsx'],
    consoleErrors: ['ReferenceError'],
    screenshotPath: 'D:/tmp/screenshot.png',
    visualDiff: '通过',
  })

  assert.match(output, /# 当前前端工作流状态/)
  assert.match(output, /阶段：verify/)
  assert.match(output, /Console 错误数：1/)
  assert.doesNotMatch(output, /\{state|\{image/)
})
