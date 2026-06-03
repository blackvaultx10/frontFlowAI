import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, isAbsolute, resolve } from 'node:path'

export type RequirementImage = {
  alt: string
  rawPath: string
  absolutePath: string
}

export type RequirementBlock = {
  title: string
  level: number
  content: string
  images: RequirementImage[]
}

export type ParsedRequirement = {
  filePath: string
  title: string
  blocks: RequirementBlock[]
}

const headingPattern = /^(#{1,6})\s+(.+?)\s*$/
const imagePattern = /!\[([^\]]*)\]\(([^)]+)\)/g

function findMarkdownFileInDirectory(directoryPath: string): string | undefined {
  const candidates: string[] = []

  function walk(currentDir: string): void {
    const items = readdirSync(currentDir, { withFileTypes: true })

    for (const item of items) {
      const fullPath = resolve(currentDir, item.name)

      if (item.isDirectory()) {
        walk(fullPath)
        continue
      }

      if (item.isFile() && item.name.toLowerCase().endsWith('.md')) {
        candidates.push(fullPath)
      }
    }
  }

  walk(directoryPath)
  return candidates.sort((a, b) => a.localeCompare(b, 'zh-Hans-CN')).at(0)
}

export function resolveRequirementMarkdownPath(pathValue: string): string {
  const absolutePath = resolve(process.cwd(), pathValue)

  if (!existsSync(absolutePath)) {
    throw new Error(`需求路径不存在：${pathValue}`)
  }

  const stat = statSync(absolutePath)

  if (stat.isFile()) {
    if (!absolutePath.toLowerCase().endsWith('.md')) {
      throw new Error(`需求文件必须是 Markdown 文件：${pathValue}`)
    }

    return absolutePath
  }

  if (!stat.isDirectory()) {
    throw new Error(`需求路径不是文件或目录：${pathValue}`)
  }

  const markdownPath = findMarkdownFileInDirectory(absolutePath)

  if (!markdownPath) {
    throw new Error(`需求目录下没有找到 Markdown 文件：${pathValue}`)
  }

  return markdownPath
}

function normalizeImagePath(rawPath: string, requirementDir: string): string {
  const cleanPath = rawPath.trim().replace(/^['"]|['"]$/g, '')

  if (/^https?:\/\//i.test(cleanPath)) {
    return cleanPath
  }

  return isAbsolute(cleanPath) ? cleanPath : resolve(requirementDir, cleanPath)
}

function extractImages(content: string, requirementDir: string): RequirementImage[] {
  const images: RequirementImage[] = []
  let match: RegExpExecArray | null

  imagePattern.lastIndex = 0

  while ((match = imagePattern.exec(content)) !== null) {
    const rawPath = match[2]?.trim()

    if (!rawPath) {
      continue
    }

    images.push({
      alt: match[1]?.trim() ?? '',
      rawPath,
      absolutePath: normalizeImagePath(rawPath, requirementDir),
    })
  }

  return images
}

export function parseRequirementMarkdown(filePath: string): ParsedRequirement {
  const absolutePath = resolveRequirementMarkdownPath(filePath)
  const requirementDir = dirname(absolutePath)
  const text = readFileSync(absolutePath, 'utf8').replace(/^\uFEFF/, '')
  const lines = text.split(/\r?\n/)
  const blocks: RequirementBlock[] = []
  let documentTitle = ''
  let current:
    | {
        title: string
        level: number
        lines: string[]
      }
    | undefined

  function flushCurrent(): void {
    if (!current) {
      return
    }

    const content = current.lines.join('\n').trim()
    blocks.push({
      title: current.title,
      level: current.level,
      content,
      images: extractImages(content, requirementDir),
    })
  }

  for (const line of lines) {
    const heading = line.match(headingPattern)

    if (!heading) {
      current?.lines.push(line)
      continue
    }

    flushCurrent()

    const level = heading[1]?.length ?? 1
    const title = heading[2]?.trim() ?? ''

    if (!documentTitle && level === 1) {
      documentTitle = title
    }

    current = {
      title,
      level,
      lines: [],
    }
  }

  flushCurrent()

  if (blocks.length === 0) {
    blocks.push({
      title: documentTitle || '未命名需求',
      level: 1,
      content: text.trim(),
      images: extractImages(text, requirementDir),
    })
  }

  return {
    filePath: absolutePath,
    title: documentTitle || blocks[0]?.title || '未命名需求',
    blocks,
  }
}

export function findRequirementBlock(
  requirement: ParsedRequirement,
  userGoal: string,
): RequirementBlock | undefined {
  const normalizedGoal = userGoal.trim().toLowerCase()

  if (!normalizedGoal) {
    return requirement.blocks[0]
  }

  const normalizeTitle = (title: string): string =>
    title
      .toLowerCase()
      .replace(/^\d+([.、\)-]|\s+)\s*/, '')
      .trim()

  return (
    requirement.blocks.find((block) => normalizedGoal.includes(block.title.toLowerCase())) ??
    requirement.blocks.find((block) => block.title.toLowerCase().includes(normalizedGoal)) ??
    requirement.blocks.find((block) => {
      const normalizedTitle = normalizeTitle(block.title)
      return Boolean(normalizedTitle) && normalizedGoal.includes(normalizedTitle)
    }) ??
    requirement.blocks.find((block) => block.content.toLowerCase().includes(normalizedGoal)) ??
    requirement.blocks.find((block) => normalizedGoal.includes(block.content.toLowerCase()))
  )
}

export function getImplementationBlocks(requirement: ParsedRequirement): RequirementBlock[] {
  const numberedBlocks = requirement.blocks.filter((block) => /^\d+([.、\)-]|\s+)/.test(block.title.trim()))

  if (numberedBlocks.length > 0) {
    return numberedBlocks
  }

  const blocksWithContent = requirement.blocks.filter((block) => block.content.trim() || block.images.length > 0)
  return blocksWithContent.length > 0 ? blocksWithContent : requirement.blocks
}

export function formatRequirementSummary(
  requirement: ParsedRequirement,
  targetBlock?: RequirementBlock,
): string {
  const blockLines = requirement.blocks.map((block, index) => {
    const imageText =
      block.images.length === 0
        ? '无图片'
        : block.images.map((image) => `${image.alt || '未命名'} -> ${image.absolutePath}`).join('；')
    return `${index + 1}. ${'#'.repeat(block.level)} ${block.title}：${imageText}`
  })

  return [
    '# 需求文档解析结果',
    '',
    `文档：${requirement.filePath}`,
    `标题：${requirement.title}`,
    '',
    '## 功能块',
    ...blockLines,
    '',
    '## 当前匹配功能块',
    targetBlock
      ? [
          `标题：${targetBlock.title}`,
          '',
          targetBlock.content || '无正文',
          '',
          '### 图片',
          ...(targetBlock.images.length === 0
            ? ['无']
            : targetBlock.images.map((image) => `- ${image.alt || '未命名'}：${image.absolutePath}`)),
        ].join('\n')
      : '未匹配到明确功能块，请指定功能标题或编号。',
  ].join('\n')
}
