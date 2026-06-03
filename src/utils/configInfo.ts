import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

type FrontSettings = {
  apiKey?: string
  baseURL?: string
  embeddingApiKey?: string
  embeddingBaseURL?: string
  embeddingModel?: string
  mcpServer?: Record<string, unknown>
  model?: string
  provider?: string
  ragEnabled?: boolean
}

export type ConfigInfo = {
  activePath?: string
  checkedPaths: string[]
  settings: FrontSettings
}

function readSettings(filePath: string): FrontSettings | undefined {
  if (!existsSync(filePath)) {
    return undefined
  }

  try {
    return JSON.parse(readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '')) as FrontSettings
  } catch {
    return undefined
  }
}

export function getConfigInfo(cwd = process.cwd()): ConfigInfo {
  const checkedPaths = [
    join(cwd, '.front', 'settings.json'),
    join(homedir(), '.front', 'settings.json'),
  ]

  for (const filePath of checkedPaths) {
    const settings = readSettings(filePath)

    if (settings) {
      return {
        activePath: filePath,
        checkedPaths,
        settings,
      }
    }
  }

  return {
    checkedPaths,
    settings: {},
  }
}

function maskSecret(value: string | undefined): string {
  if (!value) {
    return 'not configured'
  }

  if (value.length <= 8) {
    return 'configured'
  }

  return `${value.slice(0, 4)}...${value.slice(-4)}`
}

export function formatConfigWhere(info = getConfigInfo()): string {
  return [
    '# Config Paths',
    '',
    `Active config: ${info.activePath ?? 'none'}`,
    '',
    'Checked paths:',
    ...info.checkedPaths.map((filePath) => `- ${filePath}${existsSync(filePath) ? ' (exists)' : ''}`),
  ].join('\n')
}

export function formatConfigShow(info = getConfigInfo()): string {
  const settings = info.settings
  const mcpServers = settings.mcpServer ? Object.keys(settings.mcpServer) : []

  return [
    '# Config Summary',
    '',
    `Active config: ${info.activePath ?? 'none'}`,
    `Provider: ${settings.provider ?? 'openai'}`,
    `Model: ${settings.model ?? 'default'}`,
    `Base URL: ${settings.baseURL ?? 'default'}`,
    `API key: ${maskSecret(settings.apiKey ?? process.env.OPENAI_API_KEY ?? process.env.KIMI_API_KEY ?? process.env.MOONSHOT_API_KEY)}`,
    `RAG enabled: ${settings.ragEnabled === true ? 'yes' : 'no'}`,
    `Embedding model: ${settings.embeddingModel ?? 'text-embedding-v4'}`,
    `Embedding base URL: ${settings.embeddingBaseURL ?? 'default'}`,
    `Embedding key: ${maskSecret(settings.embeddingApiKey ?? process.env.EMBEDDING_API_KEY ?? process.env.DASHSCOPE_API_KEY)}`,
    `MCP servers: ${mcpServers.length ? mcpServers.join(', ') : 'none'}`,
  ].join('\n')
}
