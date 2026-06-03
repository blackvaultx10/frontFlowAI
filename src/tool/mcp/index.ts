import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { SSEClientTransport } from '@modelcontextprotocol/sdk/client/sse.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import type { Transport } from '@modelcontextprotocol/sdk/shared/transport.js'
import type { ToolClient, ToolDefinition } from '../types.js'

type McpServerConfig = {
  args?: string[]
  command?: string
  env?: Record<string, string>
  headers?: Record<string, string>
  type?: 'http' | 'streamablehttp' | 'sse' | 'stdio'
  url?: string
}

type FrontSettings = {
  mcpServer?: Record<string, McpServerConfig>
}

const mcpConnectTimeoutMs = 15000

function withTimeout<T>(promise: Promise<T>, message: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(message))
    }, mcpConnectTimeoutMs)

    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error: unknown) => {
        clearTimeout(timer)
        reject(error)
      },
    )
  })
}

function readMcpConfigFrom(dir: string): Record<string, McpServerConfig> {
  const configPath = join(dir, '.front', 'settings.json')

  if (!existsSync(configPath)) {
    return {}
  }

  try {
    const content = readFileSync(configPath, 'utf8').replace(/^\uFEFF/, '')
    const config = JSON.parse(content) as FrontSettings
    return config.mcpServer ?? {}
  } catch {
    return {}
  }
}

export function getMcpConfig(): Array<McpServerConfig & { name: string }> {
  const userConfig = readMcpConfigFrom(homedir())
  const projectConfig = readMcpConfigFrom(process.cwd())
  const mergedConfig = { ...userConfig, ...projectConfig }

  return Object.entries(mergedConfig).map(([name, server]) => ({
    ...server,
    name,
  }))
}

async function createTransport(server: McpServerConfig) {
  const { args, command, env, headers = {}, type, url } = server

  if ((type === 'http' || type === 'streamablehttp') && url) {
    return new StreamableHTTPClientTransport(new URL(url), {
      requestInit: {
        headers,
      },
    })
  }

  if (type === 'sse' && url) {
    return new SSEClientTransport(new URL(url), {
      requestInit: {
        headers,
      },
    })
  }

  if (type === 'stdio' && command) {
    const params: { args?: string[]; command: string; env?: Record<string, string> } = {
      command,
    }

    if (args) {
      params.args = args
    }

    if (env) {
      params.env = env
    }

    return new StdioClientTransport(params)
  }

  return undefined
}

function normalizeMcpTool(serverName: string, tool: ToolDefinition): ToolDefinition {
  return {
    ...tool,
    name: `${serverName}__${tool.name}`,
  }
}

function createPrefixedMcpClient(client: Client, originalToolName: string): ToolClient {
  return {
    listTools() {
      return {
        tools: [],
      }
    },
    async callTool({ arguments: args }) {
      const result = await client.callTool({
        name: originalToolName,
        arguments: args,
      })

      return result as Awaited<ReturnType<ToolClient['callTool']>>
    },
  }
}

export async function linkMcpAndListTool(
  targetList: ToolDefinition[],
  targetMap: Record<string, ToolClient>,
): Promise<void> {
  const mcpList = getMcpConfig()

  for (const mcpServer of mcpList) {
    try {
      const transport = await createTransport(mcpServer)

      if (!transport) {
        continue
      }

      const client = new Client({
        name: 'frontflowai-mcp-client',
        version: '1.0.0',
      })

      await withTimeout(
        client.connect(transport as unknown as Transport),
        `MCP server connect timeout: ${mcpServer.name}`,
      )
      const mcpTools = await withTimeout(
        client.listTools(),
        `MCP server listTools timeout: ${mcpServer.name}`,
      )

      for (const tool of mcpTools.tools as ToolDefinition[]) {
        const toolWithPrefix = normalizeMcpTool(mcpServer.name, tool)
        targetMap[toolWithPrefix.name] = createPrefixedMcpClient(client, tool.name)
        targetList.push(toolWithPrefix)
      }
    } catch {
      continue
    }
  }
}
