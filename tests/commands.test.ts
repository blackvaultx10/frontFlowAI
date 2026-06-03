import assert from 'node:assert/strict'
import test from 'node:test'
import { filterCommands, getAllCommands, isCommand } from '../src/commands/index.js'

test('command registry exposes internal workflow commands with readable descriptions', () => {
  const commands = getAllCommands()
  const required = [
    '/init',
    '/config:show',
    '/config:where',
    '/project:profile',
    '/spec:parse',
    '/spec:plan',
    '/spec:verify',
    '/git:summary',
    '/rag:status',
    '/report:status',
    '/report:handoff',
  ]

  for (const name of required) {
    const command = commands.find((item) => item.name === name)
    assert.ok(command, `missing command: ${name}`)
    assert.doesNotMatch(command.description, /鏄|鐢|鍙|绌|閫|鎼/)
    assert.doesNotMatch(command.description, /\?{2,}/)
  }
})

test('command helpers detect and filter builtin commands', () => {
  assert.equal(isCommand('/spec:parse docs/spec.md'), true)
  assert.equal(isCommand('/not-exists'), false)
  assert.deepEqual(
    filterCommands('git').map((command) => command.name),
    ['/git:diff', '/git:summary', '/git:commit-msg', '/git:review'],
  )
})
