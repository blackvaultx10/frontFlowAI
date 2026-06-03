import assert from 'node:assert/strict'
import test from 'node:test'
import { formatHandoffReport, formatStatusReport } from '../src/utils/report.js'

test('formatStatusReport renders project workflow and git sections', async () => {
  const output = await formatStatusReport()

  assert.match(output, /frontFlowAI Status Report/)
  assert.match(output, /## Project/)
  assert.match(output, /## Workflow/)
  assert.match(output, /## Git/)
})

test('formatHandoffReport renders delivery-oriented sections', async () => {
  const output = await formatHandoffReport()

  assert.match(output, /Frontend Handoff Report/)
  assert.match(output, /## Scope/)
  assert.match(output, /## Changed Files/)
  assert.match(output, /## Validation/)
  assert.match(output, /Current Workflow State/)
})
