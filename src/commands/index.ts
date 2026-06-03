import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { basename, dirname, join, relative, resolve } from 'node:path'
import type readline from 'node:readline'
import { fileURLToPath } from 'node:url'
import type { ChatCompletionMessageParam } from 'openai/resources/chat/completions'
import { clearRagIndex, formatRagResults, formatRagStatus, indexRagDocuments, listRagDocuments, searchLocalVector } from '../utils/ragHandle.js'
import { filterFiles, scanFiles } from '../files/index.js'
import { getHistory, getHistoryDir, getMemoryPrompt, getMemoryPaths, getNowMemory, saveMemory } from '../utils/memoryUtils.js'
import { debugPage } from '../utils/debuggerUtils.js'
import { formatDoctorReport } from '../utils/doctor.js'
import { formatConfigShow, formatConfigWhere } from '../utils/configInfo.js'
import { formatInitResult, initFrontWorkspace } from '../utils/projectInit.js'
import { analyzeProject, formatProjectProfile } from '../utils/projectProfile.js'
import { formatCommitMessage, formatGitDiff, formatGitReview, formatGitSummary } from '../utils/gitAssist.js'
import { formatHandoffReport, formatStatusReport } from '../utils/report.js'
import { getSkillHeaders, readRules } from '../utils/contextRead.js'
import { assertSafePath, truncateText } from '../tool/local/common.js'
import { formatWorkflowState, readWorkflowState, writeWorkflowState } from '../workflow/workflowState.js'
import { parseSpecCommand, planSpecCommand, verifySpecCommand } from '../workflow/specCommands.js'
import logger from '../utils/logger.js'

type CommandContext = {
  messages: ChatCompletionMessageParam[]
  promptUser: () => Promise<void>
  rl: readline.Interface
}

type CommandItem = {
  description: string
  name: string
}

type CustomCommand = {
  content: string
  description: string
  filePath: string
}

type BuiltinCommand = {
  description: string
  execute: (context: CommandContext, input: string) => boolean | string | Promise<boolean | string>
}

const aliasHandlers: Record<string, string> = {
  exit: '/exit',
  quit: '/quit',
}

const currentFile = fileURLToPath(import.meta.url)
const toolProjectRoot = resolve(dirname(currentFile), '..', '..')

const builtinCommandHandlers: Record<string, BuiltinCommand> = {
  '/help': {
    description: 'Show available commands',
    execute: ({ promptUser }) => {
      logger.log('', 'white')
      logger.log('Available commands:', 'cyan')

      for (const command of getAllCommands()) {
        logger.log(`  ${command.name.padEnd(20)} - ${command.description}`, 'white')
      }

      logger.log('', 'white')
      logger.log('Tips:', 'cyan')
      logger.log('  Type / to pick a command.', 'white')
      logger.log('  Type @ to attach a workspace file as AI context.', 'white')
      logger.log('  Suggested flow: /project:profile -> /spec:parse -> /spec:plan -> /spec:verify.', 'white')
      logger.log('', 'white')
      void promptUser()
      return true
    },
  },
  '/clear': {
    description: 'Clear conversation history',
    execute: ({ messages, promptUser }) => {
      messages.length = 0
      logger.log('对话历史已清空。', 'green')
      void promptUser()
      return true
    },
  },
  '/context': {
    description: 'Attach a summary of current conversation',
    execute: ({ messages }) => {
      if (messages.length === 0) {
        return '当前没有对话历史。'
      }

      return messages
        .map((message, index) => {
          const content =
            typeof message.content === 'string' ? message.content.replace(/\s+/g, ' ') : ''
          const preview = content.length > 80 ? `${content.slice(0, 80)}...` : content
          return `${index + 1}. [${message.role}] ${preview}`
        })
        .join('\n')
    },
  },
  '/config:show': {
    description: 'Show active configuration with secrets masked',
    execute() {
      return formatConfigShow()
    },
  },
  '/config:where': {
    description: 'Show config lookup paths and active config file',
    execute() {
      return formatConfigWhere()
    },
  },
  '/init': {
    description: 'Initialize .front workspace templates',
    execute() {
      return formatInitResult(initFrontWorkspace())
    },
  },
  '/doctor': {
    description: 'Check runtime, config, dependencies, and build output',
    execute() {
      return formatDoctorReport()
    },
  },
  '/rag:index': {
    description: 'Build local RAG index',
    async execute() {
      return await indexRagDocuments()
    },
  },
  '/rag:status': {
    description: 'Show local RAG document and index status',
    execute() {
      return formatRagStatus()
    },
  },
  '/rag:list': {
    description: 'List local RAG documents',
    execute() {
      return listRagDocuments()
    },
  },
  '/rag:clear': {
    description: 'Clear local RAG index; scope: current, user, all',
    execute(_context, input) {
      const scope = removeCommandFromInput(input) || 'current'

      if (!['current', 'user', 'all'].includes(scope)) {
        return 'Scope must be one of: current, user, all. Example: /rag:clear current'
      }

      return clearRagIndex(scope as 'current' | 'user' | 'all')
    },
  },
  '/rag:search': {
    description: 'Search local RAG knowledge base',
    async execute(_context, input) {
      const query = removeCommandFromInput(input)

      if (!query) {
        return '请提供搜索内容，例如：/rag:search 页面规范'
      }

      const results = await searchLocalVector(query)
      const content = formatRagResults(results)
      return content || '未检索到相关知识库内容。请先执行 /rag:index。'
    },
  },
  '/memory:show': {
    description: 'Show long-term memory',
    execute() {
      const { projectMemory, userMemory } = getNowMemory()
      const { projectMemoryPath, userMemoryPath } = getMemoryPaths()

      return [
        '# 当前长期记忆',
        '',
        `## 项目级记忆：${projectMemoryPath}`,
        projectMemory || '暂无',
        '',
        `## 用户级记忆：${userMemoryPath}`,
        userMemory || '暂无',
      ].join('\n')
    },
  },
  '/memory:template': {
    description: 'Generate memory summary prompt',
    execute() {
      return getMemoryPrompt()
    },
  },
  '/memory:save-project': {
    description: 'Save project-level memory',
    execute(_context, input) {
      const content = removeCommandFromInput(input)

      if (!content) {
        return '请提供项目级记忆内容，例如：/memory:save-project 当前项目是 Node.js + TypeScript CLI。'
      }

      return saveMemory({ projectContent: content })
    },
  },
  '/memory:save-user': {
    description: 'Save user-level memory',
    execute(_context, input) {
      const content = removeCommandFromInput(input)

      if (!content) {
        return '请提供用户级记忆内容，例如：/memory:save-user 用户偏好中文回答。'
      }

      return saveMemory({ userContent: content })
    },
  },
  '/report:status': {
    description: 'Show a compact project, workflow, and Git status report',
    async execute() {
      return await formatStatusReport()
    },
  },
  '/report:handoff': {
    description: 'Generate a frontend handoff report for review or delivery',
    async execute() {
      return await formatHandoffReport()
    },
  },
  '/git:diff': {
    description: 'Show current Git diff',
    async execute() {
      return await formatGitDiff()
    },
  },
  '/git:summary': {
    description: 'Summarize current Git changes',
    async execute() {
      return await formatGitSummary()
    },
  },
  '/git:commit-msg': {
    description: 'Suggest a commit message for current changes',
    async execute() {
      return await formatCommitMessage()
    },
  },
  '/git:review': {
    description: 'Run a lightweight review of current Git changes',
    async execute() {
      return await formatGitReview()
    },
  },
  '/project:profile': {
    description: 'Analyze frontend project stack and key directories',
    execute() {
      const profile = analyzeProject()
      writeWorkflowState({
        projectType: profile.summary,
      })
      return formatProjectProfile(profile)
    },
  },
  '/spec:parse': {
    description: 'Parse a frontend requirement Markdown file',
    execute(_context, input) {
      try {
        return parseSpecCommand(removeCommandFromInput(input))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown spec parse error'
        return `???????${message}`
      }
    },
  },
  '/spec:plan': {
    description: 'Create an implementation plan from a requirement Markdown file',
    execute(_context, input) {
      try {
        return planSpecCommand(removeCommandFromInput(input))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown spec plan error'
        return `???????${message}`
      }
    },
  },
  '/spec:verify': {
    description: 'Verify current workflow page with Playwright',
    async execute(_context, input) {
      return await verifySpecCommand(removeCommandFromInput(input))
    },
  },
  '/workflow:state': {
    description: 'Show current frontend workflow state',
    execute() {
      return formatWorkflowState()
    },
  },
  '/workflow:url': {
    description: 'Set current page debug URL',
    execute(_context, input) {
      const browserUrl = removeCommandFromInput(input)

      if (!browserUrl) {
        return '请提供页面地址，例如：/workflow:url http://localhost:8000/customer'
      }

      const state = writeWorkflowState({ browserUrl })
      return formatWorkflowState(state)
    },
  },
  '/workflow:debug': {
    description: 'Debug page, collect console errors, and screenshot',
    async execute(_context, input) {
      const inputUrl = removeCommandFromInput(input)
      const url = inputUrl || readWorkflowState().browserUrl

      if (!url) {
        return '请先设置页面地址，例如：/workflow:url http://localhost:8000/customer'
      }

      const result = await debugPage({ url })
      const state = writeWorkflowState({
        phase: result.success ? 'review' : 'verify',
        browserUrl: url,
        consoleErrors: result.errors,
        ...(result.screenshotPath ? { screenshotPath: result.screenshotPath } : {}),
      })

      return [
        '# 浏览器调试结果',
        '',
        `状态：${result.success ? '通过' : '失败'}`,
        `地址：${result.url}`,
        `消息：${result.message}`,
        `截图：${result.screenshotPath || '无'}`,
        '',
        '## Console Errors',
        ...(result.errors.length === 0 ? ['无'] : result.errors.map((error) => `- ${error}`)),
        '',
        formatWorkflowState(state),
      ].join('\\n')
    },
  },
  '/files:list': {
    description: 'List workspace files',
    execute() {
      const allFiles = scanFiles()
      const files = allFiles.slice(0, 200)

      if (files.length === 0) {
        return 'No files found in the current workspace.'
      }

      return [
        '# Workspace Files',
        '',
        ...files.map((file) => `- ${file}`),
        allFiles.length > files.length ? '' : undefined,
        allFiles.length > files.length ? `Showing first ${files.length} of ${allFiles.length} files. Use /files:search <query> to narrow results.` : undefined,
      ].filter(Boolean).join('\n')
    },
  },
  '/files:search': {
    description: 'Search workspace files by name',
    execute(_context, input) {
      const query = removeCommandFromInput(input)

      if (!query) {
        return 'Provide a file query, for example: /files:search app'
      }

      const matches = filterFiles(scanFiles(), query).slice(0, 100)

      if (matches.length === 0) {
        return `No files matched: ${query}`
      }

      return ['# File Search Results', '', ...matches.map((file) => `- ${file}`)].join('\n')
    },
  },
  '/files:read': {
    description: 'Read a text file inside workspace',
    execute(_context, input) {
      const filePath = removeCommandFromInput(input)

      if (!filePath) {
        return 'Provide a file path, for example: /files:read src/app.ts'
      }

      try {
        const safePath = assertSafePath(filePath)
        const displayPath = relative(process.cwd(), safePath).replace(/\\/g, '/') || filePath
        return `# ${displayPath}\n\n\`\`\`\n${truncateText(readFileSync(safePath, 'utf8'))}\n\`\`\``
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown read error'
        return `Read failed: ${message}`
      }
    },
  },
  '/rules:list': {
    description: 'List loaded rule files',
    execute() {
      const rules = Array.from(readRules())

      if (rules.length === 0) {
        return 'No loaded rules.'
      }

      return [
        '# Loaded Rules',
        '',
        ...rules.map(([filePath, rule]) => {
          const name = basename(filePath)
          return `- ${name}: paths=${rule.paths.length}, triggers=${rule.triggers.length}, file=${filePath}`
        }),
      ].join('\n')
    },
  },
  '/rules:show': {
    description: 'Show rule content by file-name query',
    execute(_context, input) {
      const query = removeCommandFromInput(input).toLowerCase()

      if (!query) {
        return 'Provide a rule query, for example: /rules:show react'
      }

      const matched = Array.from(readRules()).filter(([filePath]) => basename(filePath).toLowerCase().includes(query))

      if (matched.length === 0) {
        return `No rules matched: ${query}`
      }

      return matched.map(([filePath, rule]) => `# ${basename(filePath)}\n\nFile: ${filePath}\n\n${rule.content}`).join('\n\n---\n\n')
    },
  },
  '/skills:list': {
    description: 'List loaded project and user skills',
    execute() {
      return getSkillHeaders()
    },
  },
  '/history:show': {
    description: 'Show recent saved conversation history',
    execute() {
      const history = getHistory(20)

      if (history.length === 0) {
        return `No history found. History dir: ${getHistoryDir()}`
      }

      return [
        '# Recent Conversation History',
        '',
        `History dir: ${getHistoryDir()}`,
        '',
        ...history.map((message, index) => {
          const content = typeof message.content === 'string' ? message.content.replace(/\s+/g, ' ') : '[non-text message]'
          const preview = content.length > 120 ? `${content.slice(0, 120)}...` : content
          return `${index + 1}. [${message.role}] ${preview}`
        }),
      ].join('\n')
    },
  },
  '/exit': {
    description: 'Exit',
    execute: ({ rl }) => {
      rl.close()
      return true
    },
  },
  '/quit': {
    description: 'Exit',
    execute: ({ rl }) => {
      rl.close()
      return true
    },
  },
}

let customCommandCache: Map<string, CustomCommand> | undefined
let customCommandLastLoad = 0
const cacheTtl = 5000

function loadCustomCommandsFromDir(baseDir: string): Map<string, CustomCommand> {
  const commands = new Map<string, CustomCommand>()
  const commandsDir = join(baseDir, '.front', 'commands')

  if (!existsSync(commandsDir)) {
    return commands
  }

  try {
    const subdirs = readdirSync(commandsDir, { withFileTypes: true }).filter((item) =>
      item.isDirectory(),
    )

    for (const subdir of subdirs) {
      const subdirPath = join(commandsDir, subdir.name)
      const files = readdirSync(subdirPath, { withFileTypes: true }).filter(
        (item) => item.isFile() && item.name.endsWith('.md'),
      )

      for (const file of files) {
        const filePath = join(subdirPath, file.name)
        const content = readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '')
        const firstLine = content.trim().split('\n')[0]
        const description = firstLine?.startsWith('#')
          ? firstLine.replace(/^#+\s*/, '').trim()
          : `自定义命令（${subdir.name}/${file.name}）`
        const commandName = `/${subdir.name}:${basename(file.name, '.md')}`.toLowerCase()

        commands.set(commandName, {
          content,
          description,
          filePath,
        })
      }
    }
  } catch {
    logger.log(`扫描自定义命令失败：${commandsDir}`, 'red')
  }

  return commands
}

function loadAllCustomCommands(): Map<string, CustomCommand> {
  const now = Date.now()

  if (customCommandCache && now - customCommandLastLoad < cacheTtl) {
    return customCommandCache
  }

  const commands = new Map<string, CustomCommand>()

  for (const baseDir of [toolProjectRoot, process.env.USERPROFILE, process.env.HOME, process.cwd()].filter(
    Boolean,
  ) as string[]) {
    const loaded = loadCustomCommandsFromDir(baseDir)
    for (const [name, command] of loaded) {
      commands.set(name, command)
    }
  }

  customCommandCache = commands
  customCommandLastLoad = now
  return commands
}

function getAllCustomCommands(): CommandItem[] {
  return Array.from(loadAllCustomCommands()).map(([name, command]) => ({
    description: command.description,
    name,
  }))
}

export function getAllCommands(): CommandItem[] {
  const builtin = Object.entries(builtinCommandHandlers).map(([name, command]) => ({
    description: command.description,
    name,
  }))

  return [...builtin, ...getAllCustomCommands()]
}

export function filterCommands(prefix: string): CommandItem[] {
  const commands = getAllCommands()

  if (!prefix) {
    return commands
  }

  const normalizedPrefix = `/${prefix.toLowerCase()}`
  return commands.filter((command) => command.name.toLowerCase().startsWith(normalizedPrefix))
}

export function isCommand(text: string): boolean {
  const command = text.trim().split(/\s+/)[0]?.toLowerCase()

  if (!command) {
    return false
  }

  if (aliasHandlers[command]) {
    return true
  }

  if (!command.startsWith('/')) {
    return false
  }

  return Boolean(builtinCommandHandlers[command] || loadAllCustomCommands().has(command))
}

export function removeCommandFromInput(input: string): string {
  const command = input.trim().split(/\s+/)[0]?.toLowerCase()

  if (!command) {
    return input
  }

  const normalizedCommand = aliasHandlers[command] ?? command
  return input.trim().substring(normalizedCommand.length).trim()
}

export async function executeCommand(
  input: string,
  context: CommandContext,
): Promise<boolean | string> {
  const command = input.trim().split(/\s+/)[0]?.toLowerCase()

  if (!command) {
    return false
  }

  const normalizedCommand = aliasHandlers[command] ?? command
  const builtin = builtinCommandHandlers[normalizedCommand]

  if (builtin) {
    return await builtin.execute(context, input)
  }

  const customCommand = loadAllCustomCommands().get(normalizedCommand)

  if (!customCommand) {
    return false
  }

  try {
    return readFileSync(customCommand.filePath, 'utf8').replace(/^\uFEFF/, '')
  } catch {
    return customCommand.content
  }
}


