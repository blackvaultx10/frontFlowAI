import assert from 'node:assert/strict'
import test from 'node:test'
import {
  normalizeBaseURL,
  resolveAISettings,
  resolveModel,
  resolveProvider,
} from '../src/request/index.js'

test('normalizeBaseURL adapts kimi coding URLs for each provider', () => {
  assert.equal(normalizeBaseURL(undefined, 'kimi-code-anthropic'), 'https://api.kimi.com/coding')
  assert.equal(normalizeBaseURL('https://api.kimi.com/coding/v1/', 'kimi-code-anthropic'), 'https://api.kimi.com/coding')
  assert.equal(normalizeBaseURL('https://api.kimi.com/coding/', 'openai'), 'https://api.kimi.com/coding/v1')
})

test('resolveProvider infers kimi-code-anthropic from configured baseURL', () => {
  assert.equal(resolveProvider({ baseURL: 'https://api.kimi.com/coding/' }, {}), 'kimi-code-anthropic')
  assert.equal(resolveProvider({}, { KIMI_BASE_URL: 'https://api.kimi.com/coding' }), 'kimi-code-anthropic')
  assert.equal(resolveProvider({}, {}), 'openai')
})

test('resolveModel uses explicit values before provider defaults', () => {
  assert.equal(resolveModel({ model: 'custom-model' }, undefined, {}), 'custom-model')
  assert.equal(resolveModel({}, 'https://api.kimi.com/coding', {}), 'kimi-for-coding')
  assert.equal(resolveModel({}, undefined, {}), 'gpt-4o-mini')
})

test('resolveAISettings resolves key, provider, baseURL and model without leaking process env', () => {
  const resolved = resolveAISettings(
    {
      baseURL: 'https://api.kimi.com/coding/v1',
    },
    {
      KIMI_API_KEY: 'test-key',
    },
  )

  assert.deepEqual(resolved, {
    apiKey: 'test-key',
    baseURL: 'https://api.kimi.com/coding',
    model: 'kimi-for-coding',
    provider: 'kimi-code-anthropic',
  })
})
