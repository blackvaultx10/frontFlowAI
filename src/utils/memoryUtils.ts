import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { homedir } from 'node:os'
import type { ChatCompletionMessageParam } from 'openai/resources/chat/completions'

export type MemoryContent = {
  projectMemory: string
  userMemory: string
}

export type MemoryPaths = {
  projectMemoryPath: string
  userMemoryPath: string
}

function readTextFile(filePath: string): string {
  return readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '')
}

function ensureFile(filePath: string): void {
  if (!existsSync(filePath)) {
    mkdirSync(dirname(filePath), { recursive: true })
    writeFileSync(filePath, '', 'utf8')
  }
}

export function getMemoryPaths(): MemoryPaths {
  return {
    projectMemoryPath: join(process.cwd(), '.front', 'memory', 'memory.md'),
    userMemoryPath: join(homedir(), '.front', 'memory', 'memory.md'),
  }
}

export function getNowMemory(): MemoryContent {
  const { projectMemoryPath, userMemoryPath } = getMemoryPaths()
  ensureFile(projectMemoryPath)
  ensureFile(userMemoryPath)

  return {
    projectMemory: readTextFile(projectMemoryPath),
    userMemory: readTextFile(userMemoryPath),
  }
}

export function saveMemory({
  projectContent,
  userContent,
}: {
  projectContent?: string
  userContent?: string
}): string {
  const { projectMemoryPath, userMemoryPath } = getMemoryPaths()

  if (projectContent !== undefined) {
    ensureFile(projectMemoryPath)
    writeFileSync(projectMemoryPath, projectContent, 'utf8')
  }

  if (userContent !== undefined) {
    ensureFile(userMemoryPath)
    writeFileSync(userMemoryPath, userContent, 'utf8')
  }

  return [
    '记忆已保存。',
    projectContent === undefined ? '' : `项目级记忆：${projectMemoryPath}`,
    userContent === undefined ? '' : `用户级记忆：${userMemoryPath}`,
  ]
    .filter(Boolean)
    .join('\n')
}

export function getHistoryDir(): string {
  return join(homedir(), '.front', 'history', basename(process.cwd()))
}

export function getHistory(maxCount = 50): ChatCompletionMessageParam[] {
  const historyDir = getHistoryDir()

  if (!existsSync(historyDir)) {
    return []
  }

  const files = readdirSync(historyDir)
    .filter((file) => file.endsWith('.json'))
    .map((file) => join(historyDir, file))
    .filter((filePath) => statSync(filePath).isFile())
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)

  const records: ChatCompletionMessageParam[] = []

  for (const filePath of files) {
    try {
      const parsed = JSON.parse(readTextFile(filePath)) as unknown

      if (Array.isArray(parsed)) {
        records.push(...(parsed as ChatCompletionMessageParam[]))
      }
    } catch {
      continue
    }

    if (records.length >= maxCount) {
      return records.slice(0, maxCount)
    }
  }

  return records
}

function getContextFiles(): { projectContext: string; userContext: string } {
  const projectContextPath = join(process.cwd(), '.front.md')
  const userContextPath = join(homedir(), '.front', '.front.md')

  ensureFile(projectContextPath)
  ensureFile(userContextPath)

  return {
    projectContext: readTextFile(projectContextPath),
    userContext: readTextFile(userContextPath),
  }
}

export function getMemoryPrompt(): string {
  const templatePath = join(process.cwd(), 'src', 'docs', 'memoryTemplate.md')
  const template = readTextFile(templatePath)
  const { projectMemory, userMemory } = getNowMemory()
  const { projectContext, userContext } = getContextFiles()
  const history = getHistory()

  return template
    .replace(/\$\{projectMemory\}/g, projectMemory || '暂无')
    .replace(/\$\{userMemory\}/g, userMemory || '暂无')
    .replace(/\$\{projectContext\}/g, projectContext || '暂无')
    .replace(/\$\{userContext\}/g, userContext || '暂无')
    .replace(/\$\{history\}/g, JSON.stringify(history, null, 2))
}

export function getMemoryContextMessage(): string {
  const { projectMemory, userMemory } = getNowMemory()

  return [
    '# 长期记忆',
    '',
    '以下内容来自项目级和用户级记忆。它们用于理解用户偏好和项目背景，但不应覆盖当前工具读取到的事实。',
    '',
    '## 项目级记忆',
    projectMemory || '暂无',
    '',
    '## 用户级记忆',
    userMemory || '暂无',
  ].join('\n')
}
