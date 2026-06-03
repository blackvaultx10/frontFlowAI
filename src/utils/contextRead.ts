import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { arch, homedir, release, type } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { analyzeProject, formatProjectProfile } from './projectProfile.js'

export type RuleData = {
  content: string
  paths: string[]
  triggers: string[]
}

export type RuleMap = Map<string, RuleData>

export type SkillHeader = {
  description: string
  name: string
  path: string
}

type PackageJson = {
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
}

const filename = fileURLToPath(import.meta.url)
const currentDir = dirname(filename)
const appRootDir = resolve(currentDir, '../..')

function readTextFile(filePath: string): string {
  return readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '')
}

function hasFile(relativePath: string): boolean {
  return existsSync(resolve(process.cwd(), relativePath))
}

function readPackageJson(): PackageJson {
  const packagePath = resolve(process.cwd(), 'package.json')

  if (!existsSync(packagePath)) {
    return {}
  }

  try {
    return JSON.parse(readTextFile(packagePath)) as PackageJson
  } catch {
    return {}
  }
}

function hasDependency(packageJson: PackageJson, name: string): boolean {
  return Boolean(packageJson.dependencies?.[name] || packageJson.devDependencies?.[name])
}

export function getProjectProfile(): string {
  return formatProjectProfile(analyzeProject())
}
export function isZhcxProject(): boolean {
  const packageJson = readPackageJson()

  return (
    hasDependency(packageJson, '@zhcxkj/react-antd-extends') ||
    hasFile('docs/PAGE_STANDARD.md') ||
    hasFile('docs/AUTH_RBAC.md') ||
    hasFile('src/utils/base/operateConfig/modules') ||
    hasFile('src/utils/base/enumData/dataSource/modules')
  )
}

export function readSystem(): string {
  const docPath = join(currentDir, '../docs/systemDoc.md')
  const systemInfo = `${type()} ${release()} ${arch()}`
  const workPath = process.cwd()

  return readTextFile(docPath)
    .replace(/\$\{系统信息\}/g, systemInfo)
    .replace(/\$\{工作目录\}/g, workPath)
    .replace(/\$\{项目特征\}/g, getProjectProfile())
}

export function getUserContext(): string {
  const templatePath = join(currentDir, '../docs/userContext.md')
  const userFrontPath = join(homedir(), '.front', '.front.md')
  const projectFrontPath = join(process.cwd(), '.front.md')
  const hasUserContext = existsSync(userFrontPath)
  const hasProjectContext = existsSync(projectFrontPath)
  const userContent = hasUserContext ? readTextFile(userFrontPath) : ''
  const projectContent = hasProjectContext ? readTextFile(projectFrontPath) : ''

  return readTextFile(templatePath)
    .replace(/\$\{用户上下文路径\}/g, hasUserContext ? userFrontPath : '未找到')
    .replace(/\$\{用户上下文内容\}/g, userContent || '暂无内容')
    .replace(/\$\{项目上下文路径\}/g, hasProjectContext ? projectFrontPath : '未找到')
    .replace(/\$\{项目上下文内容\}/g, projectContent || '暂无内容')
}

function parseFrontmatterList(content: string, field: string): string[] {
  const headerMatch = content.match(/^---\s*\n([\s\S]*?)\n---\s*\n/)

  if (!headerMatch) {
    return []
  }

  const header = headerMatch[1] ?? ''
  const fieldMatch = header.match(new RegExp(`${field}:\\s*\\n([\\s\\S]*?)(?=\\n\\S|$)`))

  if (!fieldMatch) {
    return []
  }

  const listContent = fieldMatch[1] ?? ''
  return Array.from(listContent.matchAll(/^\s*-\s*["']?([^"'\n]+)["']?\s*$/gm))
    .map((match) => match[1]?.trim() ?? '')
    .filter(Boolean)
}

function loadRulesFromDir(rulesDir: string, rulesMap: RuleMap): void {
  if (!existsSync(rulesDir)) {
    return
  }

  for (const file of readdirSync(rulesDir)) {
    const filePath = join(rulesDir, file)

    if (!statSync(filePath).isFile() || !file.endsWith('.md')) {
      continue
    }

    const content = readTextFile(filePath)
    const paths = parseFrontmatterList(content, 'paths')
    const triggers = parseFrontmatterList(content, 'triggers')

    if (paths.length > 0 || triggers.length > 0) {
      rulesMap.set(filePath, {
        content,
        paths,
        triggers,
      })
    }
  }
}

export function readRules(): RuleMap {
  const rulesMap: RuleMap = new Map()

  loadRulesFromDir(join(homedir(), '.front', 'rules'), rulesMap)
  loadRulesFromDir(join(appRootDir, '.front', 'rules'), rulesMap)
  loadRulesFromDir(join(process.cwd(), '.front', 'rules'), rulesMap)

  return rulesMap
}

function parseFrontmatterField(content: string, field: string): string {
  const headerMatch = content.match(/^---\s*\n([\s\S]*?)\n---\s*\n/)

  if (!headerMatch) {
    return ''
  }

  const header = headerMatch[1] ?? ''
  const fieldMatch = header.match(new RegExp(`^${field}:\\s*(.+)$`, 'm'))
  return fieldMatch?.[1]?.trim() ?? ''
}

function loadSkillsFromDir(skillsDir: string, skills: SkillHeader[]): void {
  if (!existsSync(skillsDir)) {
    return
  }

  for (const dirName of readdirSync(skillsDir)) {
    const skillDir = join(skillsDir, dirName)

    if (!statSync(skillDir).isDirectory()) {
      continue
    }

    const skillPath = join(skillDir, 'SKILL.md')

    if (!existsSync(skillPath)) {
      continue
    }

    const content = readTextFile(skillPath)
    const name = parseFrontmatterField(content, 'name') || dirName
    const description = parseFrontmatterField(content, 'description') || '暂无描述'

    skills.push({
      description,
      name,
      path: skillPath,
    })
  }
}

export function getSkillHeaders(): string {
  const templatePath = join(currentDir, '../docs/skillTemplate.md')
  const skills: SkillHeader[] = []

  loadSkillsFromDir(join(homedir(), '.front', 'skills'), skills)
  loadSkillsFromDir(join(appRootDir, '.front', 'skills'), skills)
  loadSkillsFromDir(join(process.cwd(), '.front', 'skills'), skills)

  const skillContent = skills.length
    ? skills
        .map(
          (skill) =>
            `- 技能名称：${skill.name}\n  技能说明：${skill.description}\n  技能文件：${skill.path}`,
        )
        .join('\n')
    : '暂无可用技能。'

  return readTextFile(templatePath).replace(/\$\{技能列表\}/g, skillContent)
}
