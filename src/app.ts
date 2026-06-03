import readline from 'node:readline'
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { ChatCompletionMessageParam } from 'openai/resources/chat/completions'
import ora from 'ora'
import { select } from '@inquirer/prompts'
import { executeCommand, isCommand, removeCommandFromInput } from './commands/index.js'
import { attachFilesToMessage, matchRulesForFiles, matchRulesForInput, parseFileTags } from './files/index.js'
import {
  cleanupEnhancedPrompt,
  createEnhancedPrompt,
  enhancedQuestion,
  initFileCache,
  resumeEnhancedPrompt,
  suspendEnhancedPrompt,
  setInterruptHandler,
} from './input/index.js'
import { createOpenAIClient, getAIResponse } from './request/index.js'
import { getToolRuntime } from './tool/index.js'
import { getSkillHeaders, getUserContext, readRules, readSystem } from './utils/contextRead.js'
import { writeHistoryToFrontFile } from './utils/fsHandle.js'
import { welcomeLog } from './utils/init.js'
import { getMemoryContextMessage } from './utils/memoryUtils.js'
import { formatRagResults, searchLocalVector } from './utils/ragHandle.js'
import {
  findRequirementBlock,
  formatRequirementSummary,
  getImplementationBlocks,
  parseRequirementMarkdown,
} from './workflow/requirementParser.js'
import { writeWorkflowState } from './workflow/workflowState.js'
import logger from './utils/logger.js'

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
})

initFileCache()
createEnhancedPrompt(rl)

const rulesMap = readRules()
const systemMessage: ChatCompletionMessageParam = {
  role: 'system',
  content: readSystem(),
}
const userContextMessage: ChatCompletionMessageParam = {
  role: 'user',
  content: getUserContext(),
}
const skillHeadersMessage: ChatCompletionMessageParam = {
  role: 'user',
  content: getSkillHeaders(),
}
const messages: ChatCompletionMessageParam[] = []
let specAnalysisActive = false

function isRagEnabled(): boolean {
  const settingsPaths = [
    join(process.cwd(), '.front', 'settings.json'),
    join(homedir(), '.front', 'settings.json'),
  ]

  for (const settingsPath of settingsPaths) {
    if (!existsSync(settingsPath)) {
      continue
    }

    try {
      const settings = JSON.parse(readFileSync(settingsPath, 'utf8').replace(/^\\uFEFF/, '')) as {
        ragEnabled?: boolean
      }
      return settings.ragEnabled === true
    } catch {
      return false
    }
  }

  return false
}

function isSpecFrontendCommand(input: string): boolean {
  return /^\/spec:frontend(?:\s|$)/i.test(input.trim())
}

function hasImplementationIntent(input: string): boolean {
  return /(开始实现|继续实现|按.*计划.*改|按.*计划.*实现|写代码|修改代码|开始编码|直接改|直接开发|开发就行|直接做|不用确认|无需确认|不要确认|你直接开发|你直接改|执行实现|进入实现)/u.test(input)
}
async function buildRagMessage(input: string): Promise<ChatCompletionMessageParam | undefined> {
  if (!isRagEnabled()) {
    return undefined
  }

  try {
    const ragResults = await searchLocalVector(input)
    const ragContent = formatRagResults(ragResults)

    if (!ragContent) {
      return undefined
    }

    return {
      role: 'user',
      content: `--- 内部知识库检索结果 ---\n${ragContent}`,
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : '未知 RAG 检索错误'
    logger.log(`RAG 检索跳过：${message}`, 'yellow')
    return undefined
  }
}

function extractRequirementPath(input: string): string | undefined {
  const bracketFile = input.match(/@\[([^\]]+)\]/)?.[1]

  if (bracketFile?.trim()) {
    return bracketFile.trim()
  }

  const windowsPath = input.match(/[A-Za-z]:\\[^\r\n]+/)?.[0]

  if (!windowsPath) {
    return undefined
  }

  return windowsPath
    .replace(/\s+(实现|完成|开发|修改|优化|分析|生成|帮我|请|$).*$/u, '')
    .trim()
}

async function buildRequirementMessage(input: string): Promise<ChatCompletionMessageParam | undefined> {
  const requirementPath = extractRequirementPath(input)

  if (!requirementPath) {
    return undefined
  }

  try {
    const requirement = parseRequirementMarkdown(requirementPath)
    let targetBlock = findRequirementBlock(requirement, input)
    const implementationBlocks = getImplementationBlocks(requirement)
    const pathOnlyInput = input.trim() === requirementPath || input.trim().endsWith(requirementPath)

    if ((!targetBlock || pathOnlyInput) && implementationBlocks.length > 1) {
      suspendEnhancedPrompt()
      try {
        const selectedTitle = await select({
          message: `需求文档已解析，包含 ${implementationBlocks.length} 个可实现功能块。请选择当前要分析/实现的目标功能块：`,
          choices: implementationBlocks.map((block) => ({
            name: block.title,
            value: block.title,
          })),
        })
        targetBlock = implementationBlocks.find((block) => block.title === selectedTitle) ?? targetBlock
      } finally {
        resumeEnhancedPrompt()
      }
    }

    writeWorkflowState({
      phase: 'clarify',
      requirementFile: requirement.filePath,
      ...(targetBlock?.title ? { targetBlock: targetBlock.title } : {}),
      requirementImages: targetBlock?.images ?? [],
    })

    return {
      role: 'user',
      content: `--- Superpowers 需求文档解析结果 ---\n${formatRequirementSummary(requirement, targetBlock)}`,
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : '未知需求文档解析错误'
    logger.log(`需求文档解析跳过：${message}`, 'yellow')
    return undefined
  }
}

async function promptUser(
  openaiClient: Awaited<ReturnType<typeof createOpenAIClient>>,
): Promise<void> {
  const input = await enhancedQuestion('littlexu: ')
  const trimmedInput = input.trim()

  if (!trimmedInput) {
    return promptUser(openaiClient)
  }

  let commandResult: string | null = null
  let inputToProcess = input
  const specFrontendRequested = isSpecFrontendCommand(trimmedInput)
  const implementationIntent = hasImplementationIntent(trimmedInput)

  if (specFrontendRequested) {
    specAnalysisActive = true
  }

  if (isCommand(trimmedInput)) {
    const result = await executeCommand(trimmedInput, {
      messages,
      promptUser: () => promptUser(openaiClient),
      rl,
    })

    if (result === true) {
      return
    }

    if (typeof result === 'string') {
      commandResult = result
      inputToProcess = removeCommandFromInput(input)
    }
  }

  const requirementMessage = await buildRequirementMessage(inputToProcess)
  let processedInput = attachFilesToMessage(inputToProcess)
  const selectedFiles = parseFileTags(inputToProcess)

  const matchedRules = [
    matchRulesForInput(inputToProcess, rulesMap),
    selectedFiles.length > 0 ? matchRulesForFiles(selectedFiles, rulesMap) : '',
  ]
    .filter(Boolean)
    .join('\n\n')

  if (matchedRules) {
    processedInput = `${processedInput}\n\n--- 匹配到的规则 ---\n${matchedRules}`
  }

  if (commandResult) {
    processedInput = `${processedInput}\n\n--- 命令执行结果 ---\n${commandResult}`
  }

  const ragMessage = await buildRagMessage(trimmedInput)
  const toolMode: 'clarify' | 'full' | 'none' = specAnalysisActive && !implementationIntent ? 'clarify' : 'full'

  if (implementationIntent) {
    specAnalysisActive = false
  }

  const modeGuardMessage: ChatCompletionMessageParam | undefined =
    toolMode === 'clarify'
      ? {
          role: 'user',
          content:
            '--- 当前模式：轻量需求分析 ---\\n本轮只允许调用 clarify_questions 和 workflow_state。请基于已注入的需求解析、用户补充信息和已有上下文输出分析/计划；不要读取文件、搜索项目或执行命令。若需要向用户确认待确认问题，调用 clarify_questions；若需要实现，请提示用户输入开始实现。',
        }
      : implementationIntent
        ? {
            role: 'user',
            content:
              '--- 当前模式：已确认实现 ---\\n用户已经明确要求直接开发/实现。不要再要求用户提供 batchConfig、代码片段或二次确认；请主动使用 grep/glob/read_file 定位相关代码，给出必要修改并执行实现。只有遇到会删除文件、覆盖大量代码、安装依赖或存在破坏性风险时才调用 confirm。',
          }
        : undefined
  const memoryMessage: ChatCompletionMessageParam = {
    role: 'user',
    content: getMemoryContextMessage(),
  }

  messages.push({
    role: 'user',
    content: processedInput,
  })

  const abortController = new AbortController()
  const spinner = ora('AI 正在思考...').start()

  setInterruptHandler(() => {
    abortController.abort()
  })

  const response = await getAIResponse({
    messages: [
      systemMessage,
      userContextMessage,
      memoryMessage,
      skillHeadersMessage,
      ...(modeGuardMessage ? [modeGuardMessage] : []),
      ...(requirementMessage ? [requirementMessage] : []),
      ...(ragMessage ? [ragMessage] : []),
      ...messages,
    ],
    onToolEnd: () => {
      if (!abortController.signal.aborted) {
        spinner.start('AI 正在思考...')
      }
    },
    onToolStart: () => {
      spinner.stop()
    },
    openai: openaiClient,
    model: openaiClient.model,
    signal: abortController.signal,
    toolMode,
  })

  setInterruptHandler(undefined)
  spinner.stop()

  if (abortController.signal.aborted) {
    messages.pop()
    logger.log('请求已中断。', 'yellow')
    return promptUser(openaiClient)
  }

  if (response.content === '请求已中断。') {
    messages.pop()
    logger.log('请求已中断。', 'yellow')
    return promptUser(openaiClient)
  }

  messages.push(response)
  logger.log('AI：', 'green')
  logger.logMarkdown(response.content)
  return promptUser(openaiClient)
}

rl.on('close', async () => {
  cleanupEnhancedPrompt()
  await writeHistoryToFrontFile(messages)
  console.log('再见')
})

try {
  welcomeLog()
  const openaiClient = await createOpenAIClient()
  const toolRuntime = await getToolRuntime()
  logger.log(`工具系统已加载：${toolRuntime.tools.length} 个工具`, 'magenta')
  await promptUser(openaiClient)
} catch (error) {
  const message = error instanceof Error ? error.message : '未知启动错误'
  console.log(message)
  rl.close()
}








