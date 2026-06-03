import type { LocalTool, ToolCallRequest, ToolCallResult, ToolDefinition } from '../types.js'
import { isUserInterruptError } from '../../utils/errors.js'

export default class LocalClient {
  private readonly tools = new Map<string, LocalTool>()

  registerTool(tool: LocalTool): void {
    this.tools.set(tool.define.name, tool)
  }

  listTools(): { tools: ToolDefinition[] } {
    return {
      tools: Array.from(this.tools.values()).map((tool) => tool.define),
    }
  }

  async callTool({ name, arguments: args }: ToolCallRequest): Promise<ToolCallResult> {
    const tool = this.tools.get(name)

    if (!tool) {
      return {
        content: [
          {
            type: 'text',
            text: `Unknown local tool: ${name}`,
          },
        ],
        isError: true,
      }
    }

    try {
      const content = await tool.handle(args)

      return {
        content: [
          {
            type: 'text',
            text: content,
          },
        ],
      }
    } catch (error) {
      if (isUserInterruptError(error)) {
        throw error
      }

      const message = error instanceof Error ? error.message : 'Unknown tool execution error'

      return {
        content: [
          {
            type: 'text',
            text: `Tool execution failed: ${message}`,
          },
        ],
        isError: true,
      }
    }
  }
}
