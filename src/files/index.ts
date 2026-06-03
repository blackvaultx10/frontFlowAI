import { readdirSync, readFileSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import { minimatch } from 'minimatch'
import { isZhcxProject, type RuleMap } from '../utils/contextRead.js'

const excludeDirs = new Set(['node_modules', '.git', '.front', '.claude', 'dist', 'build'])
const excludeFiles = new Set(['.DS_Store', 'Thumbs.db'])

export function scanFiles(dir = process.cwd(), baseDir = dir): string[] {
  const results: string[] = []

  try {
    const items = readdirSync(dir, { withFileTypes: true })

    for (const item of items) {
      if (excludeDirs.has(item.name) || excludeFiles.has(item.name)) {
        continue
      }

      const fullPath = resolve(dir, item.name)

      if (item.isDirectory()) {
        results.push(...scanFiles(fullPath, baseDir))
        continue
      }

      results.push(relative(baseDir, fullPath).replace(/\\/g, '/'))
    }
  } catch {
    return results
  }

  return results
}

export function filterFiles(files: string[], query: string): string[] {
  if (!query) {
    return files
  }

  const lowerQuery = query.toLowerCase()
  return files.filter((file) => file.toLowerCase().includes(lowerQuery))
}

export function readFileContent(filepath: string): string {
  try {
    const fullPath = resolve(process.cwd(), filepath)
    return readFileSync(fullPath, 'utf8')
  } catch {
    return `[无法读取文件：${filepath}]`
  }
}

function resolveFileReference(reference: string): string {
  const normalizedReference = reference.replace(/\\/g, '/')
  const files = scanFiles()
  const exactMatch = files.find((file) => file.toLowerCase() === normalizedReference.toLowerCase())

  if (exactMatch) {
    return exactMatch
  }

  const prefixMatch = files.find((file) =>
    file.toLowerCase().startsWith(normalizedReference.toLowerCase()),
  )

  return prefixMatch ?? normalizedReference
}

export function parseFileTags(input: string): string[] {
  const tagRegex = /@\[([^\]]+)\]/g
  const rawTagRegex = /(^|\s)@([^\s\]]+)/g
  const files: string[] = []
  let match: RegExpExecArray | null

  while ((match = tagRegex.exec(input)) !== null) {
    const file = match[1]

    if (file) {
      files.push(resolveFileReference(file))
    }
  }

  while ((match = rawTagRegex.exec(input)) !== null) {
    const file = match[2]?.replace(/[，。,.;；:：!?！？]+$/, '')

    if (file) {
      files.push(resolveFileReference(file))
    }
  }

  return Array.from(new Set(files.filter(Boolean)))
}

export function attachFilesToMessage(input: string): string {
  const files = parseFileTags(input)

  if (files.length === 0) {
    return input
  }

  let result = input
  result += '\n\n--- 附加文件内容 ---'

  for (const file of files) {
    const content = readFileContent(file)
    result += `\n\n## ${file}\n\`\`\`\n${content}\n\`\`\``
  }

  return result
}

function shouldSkipRule(ruleFile: string, shouldUseZhcxRules: boolean): boolean {
  return !shouldUseZhcxRules && ruleFile.replace(/\\/g, '/').includes('/zhcx-')
}

function getMatchedRuleContents(ruleFiles: string[], rulesMap: RuleMap): string {
  return Array.from(new Set(ruleFiles)).map((ruleFile) => rulesMap.get(ruleFile)?.content ?? '').filter(Boolean).join('\n\n')
}

export function matchRulesForFiles(files: string[], rulesMap: RuleMap): string {
  const matchedRuleFiles: string[] = []
  const shouldUseZhcxRules = isZhcxProject()

  for (const file of files) {
    for (const [ruleFile, ruleData] of rulesMap) {
      if (matchedRuleFiles.includes(ruleFile) || shouldSkipRule(ruleFile, shouldUseZhcxRules)) {
        continue
      }

      const matched = ruleData.paths.some((pattern) => minimatch(file, pattern))

      if (matched) {
        matchedRuleFiles.push(ruleFile)
      }
    }
  }

  return getMatchedRuleContents(matchedRuleFiles, rulesMap)
}

export function matchRulesForInput(input: string, rulesMap: RuleMap): string {
  const matchedRuleFiles: string[] = []
  const shouldUseZhcxRules = isZhcxProject()
  const lowerInput = input.toLowerCase()

  for (const [ruleFile, ruleData] of rulesMap) {
    if (shouldSkipRule(ruleFile, shouldUseZhcxRules)) {
      continue
    }

    const matched = ruleData.triggers.some((trigger) => lowerInput.includes(trigger.toLowerCase()))

    if (matched) {
      matchedRuleFiles.push(ruleFile)
    }
  }

  return getMatchedRuleContents(matchedRuleFiles, rulesMap)
}
