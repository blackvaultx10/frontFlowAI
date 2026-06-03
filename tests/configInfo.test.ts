import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { formatConfigShow, formatConfigWhere, getConfigInfo } from '../src/utils/configInfo.js'

test('getConfigInfo reads project config before user config', () => {
  const dir = mkdtempSync(join(tmpdir(), 'frontflowai-config-'))
  mkdirSync(join(dir, '.front'), { recursive: true })
  writeFileSync(
    join(dir, '.front', 'settings.json'),
    JSON.stringify({
      apiKey: 'sk-test-secret-value',
      baseURL: 'https://example.test/v1',
      model: 'test-model',
      provider: 'openai',
      ragEnabled: true,
    }),
    'utf8',
  )

  const info = getConfigInfo(dir)

  assert.equal(info.activePath, join(dir, '.front', 'settings.json'))
  assert.equal(info.settings.model, 'test-model')
})

test('formatConfigShow masks secrets', () => {
  const output = formatConfigShow({
    activePath: 'project/.front/settings.json',
    checkedPaths: [],
    settings: {
      apiKey: 'sk-test-secret-value',
      embeddingApiKey: 'emb-secret-value',
      model: 'test-model',
      provider: 'openai',
    },
  })

  assert.match(output, /Config Summary/)
  assert.match(output, /sk-t\.\.\.alue/)
  assert.match(output, /emb-\.\.\.alue/)
  assert.doesNotMatch(output, /sk-test-secret-value/)
  assert.doesNotMatch(output, /emb-secret-value/)
})

test('formatConfigWhere renders checked paths', () => {
  const output = formatConfigWhere({
    checkedPaths: ['a/settings.json', 'b/settings.json'],
    settings: {},
  })

  assert.match(output, /Config Paths/)
  assert.match(output, /a\/settings\.json/)
  assert.match(output, /Active config: none/)
})
