import getLocalTool from './local/index.js'
import { linkMcpAndListTool } from './mcp/index.js'
import type { ToolClient, ToolDefinition } from './types.js'
import { getToolText, transformToOpenAITools } from './util.js'

type ToolRuntime = {
  executeTool(name: string, args: Record<string, unknown>): Promise<string>
  toolNameMap: Record<string, ToolClient>
  tools: ToolDefinition[]
}

let runtimePromise: Promise<ToolRuntime> | undefined

async function createToolRuntime(): Promise<ToolRuntime> {
  const { localTools, localMap } = getLocalTool()
  const tools = [...localTools]
  const toolNameMap: Record<string, ToolClient> = {
    ...localMap,
  }

  await linkMcpAndListTool(tools, toolNameMap)

  return {
    tools,
    toolNameMap,
    async executeTool(name, args) {
      const client = toolNameMap[name]

      if (!client) {
        return `Unknown tool: ${name}`
      }

      const result = await client.callTool({
        name,
        arguments: args,
      })

      return getToolText(result)
    },
  }
}

export async function getToolRuntime(): Promise<ToolRuntime> {
  runtimePromise ??= createToolRuntime()
  return runtimePromise
}

export async function getOpenAIToolList(allowedNames?: string[]) {
  const runtime = await getToolRuntime()
  const allowed = allowedNames ? new Set(allowedNames) : undefined
  const tools = allowed ? runtime.tools.filter((tool) => allowed.has(tool.name)) : runtime.tools
  return transformToOpenAITools(tools)
}

export async function executeTool(name: string, args: Record<string, unknown>): Promise<string> {
  const runtime = await getToolRuntime()
  return runtime.executeTool(name, args)
}

