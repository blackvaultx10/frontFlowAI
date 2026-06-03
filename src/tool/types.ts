export type JsonSchema = {
  type: string
  properties?: Record<string, unknown>
  required?: string[]
  [key: string]: unknown
}

export type ToolDefinition = {
  name: string
  description: string
  inputSchema: JsonSchema
}

export type OpenAIToolDefinition = {
  type: 'function'
  function: {
    name: string
    description: string
    parameters: JsonSchema
  }
}

export type ToolCallRequest = {
  name: string
  arguments: Record<string, unknown>
}

export type ToolContent = {
  type: 'text'
  text: string
}

export type ToolCallResult = {
  content: ToolContent[]
  isError?: boolean
}

export type ToolClient = {
  listTools(): Promise<{ tools: ToolDefinition[] }> | { tools: ToolDefinition[] }
  callTool(request: ToolCallRequest): Promise<ToolCallResult> | ToolCallResult
}

export type LocalTool = {
  define: ToolDefinition
  handle(args: Record<string, unknown>): Promise<string> | string
}
