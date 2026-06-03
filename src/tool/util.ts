import type { OpenAIToolDefinition, ToolDefinition } from './types.js'

export function transformToOpenAITools(tools: ToolDefinition[]): OpenAIToolDefinition[] {
  return tools.map((tool) => ({
    type: 'function',
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.inputSchema,
    },
  }))
}

export function getToolText(result: { content: Array<{ text?: string; type?: string }> }): string {
  return result.content
    .filter((item) => item.type === 'text' && typeof item.text === 'string')
    .map((item) => item.text)
    .join('\n')
}
