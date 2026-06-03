import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import OpenAI from 'openai'
import type {
  ChatCompletionMessage,
  ChatCompletionMessageParam,
} from 'openai/resources/chat/completions'
import { isUserInterruptError } from '../utils/errors.js'
import logger from '../utils/logger.js'

export type Provider = 'openai' | 'kimi-code-anthropic'

export type FrontSettings = {
  apiKey?: string
  baseURL?: string
  model?: string
  provider?: Provider
}

export type AIClientConfig = {
  apiKey: string
  baseURL?: string
  model: string
  openai?: OpenAI
  provider: Provider
}
export type RequestEnvironment = Partial<Record<string, string | undefined>>

export type ResolvedAISettings = {
  apiKey?: string
  baseURL?: string
  model: string
  provider: Provider
}

type GetAIResponseOptions = {
  messages: ChatCompletionMessageParam[]
  onToolEnd?: ((toolName: string) => void) | undefined
  onToolStart?: ((toolName: string) => void) | undefined
  openai: AIClientConfig
  model?: string
  signal?: AbortSignal
  toolMode?: 'clarify' | 'full' | 'none'
}

type KimiCodeRawPart = {
  id?: string
  input?: Record<string, unknown>
  name?: string
  text?: string
  type: string
}

type KimiCodeMessageResponse = {
  content?: KimiCodeRawPart[]
}

type KimiCodeContentPart =
  | {
      text: string
      type: 'text'
    }
  | {
      id: string
      input: Record<string, unknown>
      name: string
      type: 'tool_use'
    }
  | {
      content: string
      tool_use_id: string
      type: 'tool_result'
    }

type KimiCodeMessage = {
  role: 'user' | 'assistant'
  content: string | KimiCodeContentPart[]
}

async function loadToolRuntime() {
  return await import('../tool/index.js')
}

const requestTimeoutMs = 90_000

function createRequestSignal(parentSignal: AbortSignal | undefined): {
  cleanup(): void
  signal: AbortSignal
} {
  const controller = new AbortController()
  const timeout = setTimeout(() => {
    controller.abort(new Error(`request timeout after ${requestTimeoutMs}ms`))
  }, requestTimeoutMs)

  const abortFromParent = (): void => {
    controller.abort(parentSignal?.reason)
  }

  if (parentSignal) {
    if (parentSignal.aborted) {
      abortFromParent()
    } else {
      parentSignal.addEventListener('abort', abortFromParent, { once: true })
    }
  }

  return {
    signal: controller.signal,
    cleanup() {
      clearTimeout(timeout)
      parentSignal?.removeEventListener('abort', abortFromParent)
    },
  }
}

async function readSettings(): Promise<FrontSettings> {
  const settingsPaths = [
    join(process.cwd(), '.front', 'settings.json'),
    join(homedir(), '.front', 'settings.json'),
  ]

  for (const settingsPath of settingsPaths) {
    try {
      const content = await readFile(settingsPath, 'utf8')
      return JSON.parse(content.replace(/^\uFEFF/, '')) as FrontSettings
    } catch (error) {
      const code = error instanceof Error && 'code' in error ? error.code : undefined

      if (code === 'ENOENT') {
        continue
      }

      const message = error instanceof Error ? error.message : 'unknown error'
      throw new Error(`Failed to read settings file: ${settingsPath}. ${message}`)
    }
  }

  return {}
}

export function normalizeBaseURL(baseURL: string | undefined, provider: Provider): string | undefined {
  if (!baseURL) {
    return provider === 'kimi-code-anthropic' ? 'https://api.kimi.com/coding' : undefined
  }

  const normalized = baseURL.replace(/\/+$/, '')

  if (provider === 'kimi-code-anthropic') {
    return normalized.replace(/\/v1$/, '')
  }

  if (normalized === 'https://api.kimi.com/coding') {
    return 'https://api.kimi.com/coding/v1'
  }

  return normalized
}

export function resolveProvider(settings: FrontSettings, env: RequestEnvironment = process.env): Provider {
  if (settings.provider) {
    return settings.provider
  }

  const baseURL = settings.baseURL ?? env.OPENAI_BASE_URL ?? env.KIMI_BASE_URL

  if (baseURL?.startsWith('https://api.kimi.com/coding')) {
    return 'kimi-code-anthropic'
  }

  return 'openai'
}

export function resolveModel(
  settings: FrontSettings,
  baseURL: string | undefined,
  env: RequestEnvironment = process.env,
): string {
  const configuredModel = settings.model ?? env.OPENAI_MODEL ?? env.KIMI_MODEL

  if (configuredModel) {
    return configuredModel
  }

  if (baseURL?.startsWith('https://api.kimi.com/coding')) {
    return 'kimi-for-coding'
  }

  return 'gpt-4o-mini'
}

export function resolveAISettings(
  settings: FrontSettings,
  env: RequestEnvironment = process.env,
): ResolvedAISettings {
  const provider = resolveProvider(settings, env)
  const apiKey =
    settings.apiKey ??
    env.OPENAI_API_KEY ??
    env.MOONSHOT_API_KEY ??
    env.KIMI_API_KEY
  const baseURL = normalizeBaseURL(
    settings.baseURL ?? env.OPENAI_BASE_URL ?? env.KIMI_BASE_URL,
    provider,
  )
  const model = resolveModel(settings, baseURL, env)
  const resolved: ResolvedAISettings = {
    model,
    provider,
  }

  if (apiKey) {
    resolved.apiKey = apiKey
  }

  if (baseURL) {
    resolved.baseURL = baseURL
  }

  return resolved
}

function toKimiCodeMessages(messages: ChatCompletionMessageParam[]): KimiCodeMessage[] {
  const converted: KimiCodeMessage[] = []
  let systemPrompt = ''

  for (const message of messages) {
    if (message.role === 'system' && typeof message.content === 'string') {
      systemPrompt += `${message.content}\n`
      continue
    }

    if (
      (message.role === 'user' || message.role === 'assistant') &&
      typeof message.content === 'string'
    ) {
      converted.push({
        role: message.role,
        content: message.content,
      })
    }
  }

  if (systemPrompt && converted[0]?.role === 'user') {
    converted[0] = {
      role: 'user',
      content: `${systemPrompt.trim()}\n\n${converted[0].content}`,
    }
  }

  return converted
}

function toKimiTextResponse(contentParts: KimiCodeRawPart[]): ChatCompletionMessage {
  const content = contentParts
    .filter((part) => part.type === 'text' && part.text)
    .map((part) => part.text)
    .join('\n')

  return {
    role: 'assistant',
    content,
    refusal: null,
  }
}

function getKimiToolUses(contentParts: KimiCodeRawPart[]) {
  return contentParts.filter(
    (part): part is Extract<KimiCodeContentPart, { type: 'tool_use' }> =>
      part.type === 'tool_use' &&
      typeof part.id === 'string' &&
      typeof part.name === 'string' &&
      typeof part.input === 'object' &&
      part.input !== null,
  )
}

export async function createOpenAIClient(): Promise<AIClientConfig> {
  const settings = await readSettings()
  const { apiKey, baseURL, model, provider } = resolveAISettings(settings)

  if (!apiKey) {
    throw new Error('Missing API key. Configure apiKey in ~/.front/settings.json or use env vars.')
  }

  if (provider === 'kimi-code-anthropic') {
    const clientConfig: AIClientConfig = {
      apiKey,
      model,
      provider,
    }

    if (baseURL) {
      clientConfig.baseURL = baseURL
    }

    return clientConfig
  }

  const options: { apiKey: string; baseURL?: string } = { apiKey }

  if (baseURL) {
    options.baseURL = baseURL
  }

  const clientConfig: AIClientConfig = {
    apiKey,
    model,
    openai: new OpenAI(options),
    provider,
  }

  if (baseURL) {
    clientConfig.baseURL = baseURL
  }

  return clientConfig
}

async function getKimiCodeResponse({
  messages,
  onToolEnd,
  onToolStart,
  openai,
  model = 'kimi-for-coding',
  signal,
  toolMode = 'full',
}: GetAIResponseOptions): Promise<ChatCompletionMessage> {
  const baseURL = openai.baseURL ?? 'https://api.kimi.com/coding'
  const { executeTool, getToolRuntime } = await loadToolRuntime()
  const runtime = await getToolRuntime()
  const tools =
    toolMode === 'none'
      ? []
      : runtime.tools
          .filter((tool) => toolMode !== 'clarify' || ['clarify_questions', 'workflow_state'].includes(tool.name))
          .map((tool) => ({
          name: tool.name,
          description: tool.description,
          input_schema: tool.inputSchema,
        }))
  const workingMessages = toKimiCodeMessages(messages)
  const maxToolRounds = toolMode === 'none' ? 1 : toolMode === 'clarify' ? 5 : 30

  for (let round = 0; round < maxToolRounds; round += 1) {
    const requestSignal = createRequestSignal(signal)
    const requestInit: RequestInit = {
      method: 'POST',
      headers: {
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
        'x-api-key': openai.apiKey,
      },
      body: JSON.stringify({
        max_tokens: 32768,
        messages: workingMessages,
        model,
        ...(tools.length > 0 ? { tools } : {}),
      }),
      signal: requestSignal.signal,
    }

    const response = await fetch(`${baseURL}/v1/messages`, requestInit).finally(() => {
      requestSignal.cleanup()
    })

    if (!response.ok) {
      const text = await response.text()
      throw new Error(`${response.status} ${text}`)
    }

    const data = (await response.json()) as KimiCodeMessageResponse
    const contentParts = data.content ?? []
    const toolUses = getKimiToolUses(contentParts)

    if (toolUses.length === 0) {
      return toKimiTextResponse(contentParts)
    }

    workingMessages.push({
      role: 'assistant',
      content: contentParts as KimiCodeContentPart[],
    })

    for (const toolUse of toolUses) {
      onToolStart?.(toolUse.name)
      logger.log(`执行工具：${toolUse.name}`, 'magenta')
      const result = await executeTool(toolUse.name, toolUse.input).finally(() => {
        onToolEnd?.(toolUse.name)
      })

      workingMessages.push({
        role: 'user',
        content: [
          {
            type: 'tool_result',
            tool_use_id: toolUse.id,
            content: result,
          },
        ],
      })
    }
  }

  return {
    role: 'assistant',
    content: '工具调用轮次已达到上限，但模型还没有生成最终回答。请缩小任务范围，或让我继续当前工作流。',
    refusal: null,
  }
}

async function getOpenAIResponse({
  messages,
  onToolEnd,
  onToolStart,
  openai,
  model,
  signal,
  toolMode = 'full',
}: GetAIResponseOptions): Promise<ChatCompletionMessage> {
  if (!openai.openai) {
    throw new Error('OpenAI client is not initialized.')
  }

  const tools =
    toolMode === 'none'
      ? []
      : await (await loadToolRuntime()).getOpenAIToolList(
          toolMode === 'clarify' ? ['clarify_questions', 'workflow_state'] : undefined,
        )
  const workingMessages: ChatCompletionMessageParam[] = [...messages]
  const maxToolRounds = toolMode === 'none' ? 1 : toolMode === 'clarify' ? 5 : 30

  for (let round = 0; round < maxToolRounds; round += 1) {
    const requestSignal = createRequestSignal(signal)
    const completion = await openai.openai.chat.completions.create(
      {
        model: model ?? openai.model,
        messages: workingMessages,
        temperature: 0.7,
        ...(tools.length > 0 ? { tools } : {}),
      },
      {
        signal: requestSignal.signal,
      },
    ).finally(() => {
      requestSignal.cleanup()
    })

    const message = completion.choices[0]?.message

    if (!message) {
      return {
        role: 'assistant',
        content: 'AI request succeeded but returned no message.',
        refusal: null,
      }
    }

    if (!message.tool_calls?.length) {
      return message
    }

    workingMessages.push(message)

    for (const toolCall of message.tool_calls) {
      if (toolCall.type !== 'function') {
        continue
      }

      const toolName = toolCall.function.name
      let toolArgs: Record<string, unknown> = {}

      try {
        toolArgs = JSON.parse(toolCall.function.arguments || '{}') as Record<string, unknown>
      } catch {
        toolArgs = {}
      }

      onToolStart?.(toolName)
      logger.log(`执行工具：${toolName}`, 'magenta')
      const { executeTool } = await loadToolRuntime()
      const result = await executeTool(toolName, toolArgs).finally(() => {
        onToolEnd?.(toolName)
      })

      workingMessages.push({
        role: 'tool',
        tool_call_id: toolCall.id,
        content: result,
      })
    }
  }

  return {
    role: 'assistant',
    content: '工具调用轮次已达到上限，但模型还没有生成最终回答。请缩小任务范围，或让我继续当前工作流。',
    refusal: null,
  }
}

export async function getAIResponse({
  messages,
  onToolEnd,
  onToolStart,
  openai,
  model,
  signal,
  toolMode = 'full',
}: GetAIResponseOptions): Promise<ChatCompletionMessage> {
  try {
    if (openai.provider === 'kimi-code-anthropic') {
      const requestOptions: GetAIResponseOptions = {
        messages,
        onToolEnd,
        onToolStart,
        openai,
        model: model ?? openai.model,
        toolMode,
      }

      if (signal) {
        requestOptions.signal = signal
      }

      return await getKimiCodeResponse(requestOptions)
    }

    const requestOptions: GetAIResponseOptions = {
      messages,
      onToolEnd,
      onToolStart,
      openai,
      toolMode,
    }

    if (model) {
      requestOptions.model = model
    }

    if (signal) {
      requestOptions.signal = signal
    }

    return await getOpenAIResponse(requestOptions)
  } catch (error) {
    if (isUserInterruptError(error)) {
      return {
        role: 'assistant',
        content: '请求已中断。',
        refusal: null,
      }
    }

    const message = error instanceof Error ? error.message : 'Unknown API error'

    return {
      role: 'assistant',
      content: `AI request failed: ${message}`,
      refusal: null,
    }
  }
}














