import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

export type DoctorCheck = {
  name: string
  ok: boolean
  detail: string
}

export type DoctorReport = {
  checks: DoctorCheck[]
  summary: {
    failed: number
    passed: number
    total: number
  }
}

type Settings = {
  apiKey?: string
  baseURL?: string
  embeddingApiKey?: string
  embeddingBaseURL?: string
  embeddingModel?: string
  mcpServer?: Record<string, unknown>
  model?: string
  provider?: string
  ragEnabled?: boolean
}

function hasAnyEnv(names: string[]): boolean {
  return names.some((name) => Boolean(process.env[name]))
}

function getNodeVersionParts(version = process.versions.node): number[] {
  return version.split('.').map((part) => Number.parseInt(part, 10))
}

function isNodeAtLeast(version: string, minimum: [number, number, number]): boolean {
  const [major = 0, minor = 0, patch = 0] = getNodeVersionParts(version)
  const [minMajor, minMinor, minPatch] = minimum

  if (major !== minMajor) {
    return major > minMajor
  }

  if (minor !== minMinor) {
    return minor > minMinor
  }

  return patch >= minPatch
}

function readSettingsFile(filePath: string): Settings | undefined {
  if (!existsSync(filePath)) {
    return undefined
  }

  try {
    return JSON.parse(readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '')) as Settings
  } catch {
    return undefined
  }
}

function resolveSettings(cwd: string): {
  path?: string
  settings: Settings
} {
  const projectSettingsPath = join(cwd, '.front', 'settings.json')
  const userSettingsPath = join(homedir(), '.front', 'settings.json')
  const projectSettings = readSettingsFile(projectSettingsPath)

  if (projectSettings) {
    return {
      path: projectSettingsPath,
      settings: projectSettings,
    }
  }

  const userSettings = readSettingsFile(userSettingsPath)

  if (userSettings) {
    return {
      path: userSettingsPath,
      settings: userSettings,
    }
  }

  return {
    settings: {},
  }
}

export function createDoctorReport(cwd = process.cwd()): DoctorReport {
  const projectSettingsPath = join(cwd, '.front', 'settings.json')
  const userSettingsPath = join(homedir(), '.front', 'settings.json')
  const settingsExamplePath = join(cwd, '.front', 'settings.example.json')
  const packagePath = join(cwd, 'package.json')
  const tsconfigPath = join(cwd, 'tsconfig.json')
  const nodeModulesPath = join(cwd, 'node_modules')
  const distAppPath = join(cwd, 'dist', 'app.js')
  const distSystemDocPath = join(cwd, 'dist', 'docs', 'systemDoc.md')
  const frontDirPath = join(cwd, '.front')
  const docDirPath = join(cwd, '.front', 'doc')
  const rulesDirPath = join(cwd, '.front', 'rules')
  const skillsDirPath = join(cwd, '.front', 'skills')
  const { path: settingsPath, settings } = resolveSettings(cwd)
  const hasSettingsFile = existsSync(projectSettingsPath) || existsSync(userSettingsPath)
  const hasChatKey = Boolean(settings.apiKey) || hasAnyEnv(['OPENAI_API_KEY', 'MOONSHOT_API_KEY', 'KIMI_API_KEY'])
  const hasEmbeddingKey =
    Boolean(settings.embeddingApiKey) ||
    hasAnyEnv(['EMBEDDING_API_KEY', 'OPENAI_API_KEY', 'DASHSCOPE_API_KEY'])
  const provider = settings.provider ?? 'openai'
  const model = settings.model ?? (provider === 'kimi-code-anthropic' ? 'kimi-for-coding' : 'gpt-4o-mini')
  const baseURL = settings.baseURL ?? process.env.OPENAI_BASE_URL ?? process.env.KIMI_BASE_URL ?? '默认服务地址'
  const ragEnabled = settings.ragEnabled === true
  const mcpServers = settings.mcpServer ? Object.keys(settings.mcpServer) : []
  const checks: DoctorCheck[] = [
    {
      name: 'Node.js',
      ok: isNodeAtLeast(process.versions.node, [18, 20, 5]),
      detail: `当前版本：${process.versions.node}，要求：>= 18.20.5`,
    },
    {
      name: 'package.json',
      ok: existsSync(packagePath),
      detail: existsSync(packagePath) ? '已找到 package.json' : '当前目录缺少 package.json',
    },
    {
      name: 'TypeScript 配置',
      ok: existsSync(tsconfigPath),
      detail: existsSync(tsconfigPath) ? '已找到 tsconfig.json' : '当前目录缺少 tsconfig.json',
    },
    {
      name: '依赖目录',
      ok: existsSync(nodeModulesPath),
      detail: existsSync(nodeModulesPath) ? 'node_modules 已存在' : '未找到 node_modules，请先安装依赖',
    },
    {
      name: 'frontFlowAI 工作区',
      ok: existsSync(frontDirPath),
      detail: existsSync(frontDirPath) ? '已找到 .front 目录' : '未找到 .front 目录，可运行 /init 初始化',
    },
    {
      name: '模型配置',
      ok: hasSettingsFile || hasChatKey,
      detail: settingsPath
        ? `使用配置文件：${settingsPath}`
        : hasChatKey
          ? '使用环境变量中的模型密钥'
          : '未找到 .front/settings.json 或模型密钥环境变量',
    },
    {
      name: '模型服务',
      ok: true,
      detail: `provider=${provider}，model=${model}，baseURL=${baseURL}`,
    },
    {
      name: '示例配置',
      ok: existsSync(settingsExamplePath),
      detail: existsSync(settingsExamplePath) ? '已找到 .front/settings.example.json' : '缺少 .front/settings.example.json，可运行 /init 生成',
    },
    {
      name: '规则目录',
      ok: existsSync(rulesDirPath),
      detail: existsSync(rulesDirPath) ? '已找到 .front/rules' : '缺少 .front/rules，可运行 /init 生成',
    },
    {
      name: '技能目录',
      ok: existsSync(skillsDirPath),
      detail: existsSync(skillsDirPath) ? '已找到 .front/skills' : '缺少 .front/skills，可运行 /init 生成',
    },
    {
      name: '构建产物',
      ok: existsSync(distAppPath) && existsSync(distSystemDocPath),
      detail:
        existsSync(distAppPath) && existsSync(distSystemDocPath)
          ? 'dist/app.js 和 dist/docs 已存在'
          : '未找到完整构建产物，请运行 npm run build',
    },
    {
      name: 'RAG 状态',
      ok: !ragEnabled || hasEmbeddingKey,
      detail: ragEnabled
        ? hasEmbeddingKey
          ? `RAG 已启用，知识库目录：${docDirPath}`
          : 'RAG 已启用，但缺少 embedding 密钥'
        : `RAG 未启用，知识库目录：${docDirPath}`,
    },
    {
      name: 'MCP 配置',
      ok: true,
      detail: mcpServers.length > 0 ? `已配置：${mcpServers.join('、')}` : '未配置 MCP 服务，浏览器调试会使用本地 Playwright 能力',
    },
  ]
  const passed = checks.filter((check) => check.ok).length

  return {
    checks,
    summary: {
      failed: checks.length - passed,
      passed,
      total: checks.length,
    },
  }
}

export function formatDoctorReport(report = createDoctorReport()): string {
  return [
    '# frontFlowAI 诊断结果',
    '',
    ...report.checks.map((check) => `- ${check.ok ? '通过' : '失败'} ${check.name}：${check.detail}`),
    '',
    `汇总：${report.summary.passed}/${report.summary.total} 通过，${report.summary.failed} 项需要处理。`,
  ].join('\n')
}
