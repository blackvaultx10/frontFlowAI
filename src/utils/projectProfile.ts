import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'

export type ProjectProfile = {
  root: string
  packageManager: string | undefined
  language: string[]
  frameworks: string[]
  buildTools: string[]
  uiLibraries: string[]
  stateLibraries: string[]
  requestLibraries: string[]
  testTools: string[]
  domainSignals: string[]
  directories: {
    api: string[]
    components: string[]
    pages: string[]
    permissions: string[]
    routes: string[]
    styles: string[]
  }
  summary: string
}

type PackageJson = {
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
  scripts?: Record<string, string>
}

function readJsonFile<T>(filePath: string): T | undefined {
  if (!existsSync(filePath)) {
    return undefined
  }

  try {
    return JSON.parse(readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '')) as T
  } catch {
    return undefined
  }
}

function hasPath(root: string, relativePath: string): boolean {
  return existsSync(resolve(root, relativePath))
}

function findExisting(root: string, candidates: string[]): string[] {
  return candidates.filter((candidate) => hasPath(root, candidate))
}

function hasDependency(packageJson: PackageJson, name: string): boolean {
  return Boolean(packageJson.dependencies?.[name] || packageJson.devDependencies?.[name])
}

function hasAnyDependency(packageJson: PackageJson, names: string[]): boolean {
  return names.some((name) => hasDependency(packageJson, name))
}

function listTopLevelSourceDirs(root: string): string[] {
  const srcPath = resolve(root, 'src')

  if (!existsSync(srcPath) || !statSync(srcPath).isDirectory()) {
    return []
  }

  return readdirSync(srcPath, { withFileTypes: true })
    .filter((item) => item.isDirectory())
    .map((item) => `src/${item.name}`)
}

function detectPackageManager(root: string): string | undefined {
  if (hasPath(root, 'pnpm-lock.yaml')) {
    return 'pnpm'
  }

  if (hasPath(root, 'yarn.lock')) {
    return 'yarn'
  }

  if (hasPath(root, 'package-lock.json')) {
    return 'npm'
  }

  if (hasPath(root, 'bun.lockb') || hasPath(root, 'bun.lock')) {
    return 'bun'
  }

  return undefined
}

function pushIf(condition: boolean, target: string[], value: string): void {
  if (condition) {
    target.push(value)
  }
}

export function analyzeProject(root = process.cwd()): ProjectProfile {
  const packageJson = readJsonFile<PackageJson>(join(root, 'package.json')) ?? {}
  const scripts = Object.entries(packageJson.scripts ?? {})
  const language: string[] = []
  const frameworks: string[] = []
  const buildTools: string[] = []
  const uiLibraries: string[] = []
  const stateLibraries: string[] = []
  const requestLibraries: string[] = []
  const testTools: string[] = []
  const domainSignals: string[] = []

  pushIf(hasDependency(packageJson, 'typescript') || hasPath(root, 'tsconfig.json'), language, 'TypeScript')
  pushIf(hasAnyDependency(packageJson, ['react', 'react-dom']), frameworks, 'React')
  pushIf(hasDependency(packageJson, 'vue'), frameworks, 'Vue')
  pushIf(hasDependency(packageJson, '@angular/core'), frameworks, 'Angular')
  pushIf(hasAnyDependency(packageJson, ['umi', '@umijs/max']), frameworks, 'Umi')
  pushIf(hasDependency(packageJson, 'next'), frameworks, 'Next.js')
  pushIf(hasDependency(packageJson, 'vite') || hasPath(root, 'vite.config.ts') || hasPath(root, 'vite.config.js'), buildTools, 'Vite')
  pushIf(hasDependency(packageJson, 'webpack') || hasPath(root, 'webpack.config.js'), buildTools, 'Webpack')
  pushIf(hasDependency(packageJson, 'rsbuild') || hasDependency(packageJson, '@rsbuild/core'), buildTools, 'Rsbuild')
  pushIf(hasDependency(packageJson, 'antd'), uiLibraries, 'Ant Design')
  pushIf(hasDependency(packageJson, '@mui/material'), uiLibraries, 'MUI')
  pushIf(hasDependency(packageJson, 'element-plus'), uiLibraries, 'Element Plus')
  pushIf(hasDependency(packageJson, 'tailwindcss'), uiLibraries, 'Tailwind CSS')
  pushIf(hasDependency(packageJson, '@zhcxkj/react-antd-extends'), uiLibraries, '@zhcxkj/react-antd-extends')
  pushIf(hasDependency(packageJson, 'redux') || hasDependency(packageJson, '@reduxjs/toolkit'), stateLibraries, 'Redux')
  pushIf(hasDependency(packageJson, 'zustand'), stateLibraries, 'Zustand')
  pushIf(hasDependency(packageJson, 'pinia'), stateLibraries, 'Pinia')
  pushIf(hasDependency(packageJson, 'mobx'), stateLibraries, 'MobX')
  pushIf(hasDependency(packageJson, 'axios'), requestLibraries, 'axios')
  pushIf(hasDependency(packageJson, 'umi-request'), requestLibraries, 'umi-request')
  pushIf(hasDependency(packageJson, '@tanstack/react-query'), requestLibraries, 'TanStack Query')
  pushIf(hasDependency(packageJson, 'vitest'), testTools, 'Vitest')
  pushIf(hasDependency(packageJson, 'jest'), testTools, 'Jest')
  pushIf(hasDependency(packageJson, '@playwright/test'), testTools, 'Playwright Test')
  pushIf(scripts.some(([name]) => name === 'test'), testTools, 'package script:test')
  pushIf(hasPath(root, 'docs/PAGE_STANDARD.md'), domainSignals, '页面规范文档')
  pushIf(hasPath(root, 'docs/AUTH_RBAC.md'), domainSignals, '权限规范文档')
  pushIf(hasPath(root, 'src/utils/base/operateConfig/modules'), domainSignals, 'operateConfig 权限目录')
  pushIf(hasPath(root, 'src/utils/base/enumData/dataSource/modules'), domainSignals, '枚举数据目录')
  pushIf(hasPath(root, '.front/rules'), domainSignals, 'frontFlowAI 项目规则')
  pushIf(hasPath(root, '.front/skills'), domainSignals, 'frontFlowAI 项目技能')

  const directories = {
    api: findExisting(root, [
      'src/api',
      'src/apis',
      'src/services',
      'src/service',
      'src/request',
      'src/utils/request',
      'src/utils/base/api',
    ]),
    components: findExisting(root, ['src/components', 'src/widgets', 'src/shared/components']),
    pages: findExisting(root, ['src/pages', 'src/views', 'src/routes', 'app', 'pages']),
    permissions: findExisting(root, [
      'src/access',
      'src/permission',
      'src/permissions',
      'src/utils/base/operateConfig/modules',
      'config/access.ts',
    ]),
    routes: findExisting(root, ['config/routes', 'config/routes/modules', 'src/router', 'src/routes', 'app']),
    styles: findExisting(root, ['src/styles', 'src/assets/styles', 'src/global.less', 'src/index.css', 'tailwind.config.js']),
  }
  const topLevelSourceDirs = listTopLevelSourceDirs(root)

  for (const dir of topLevelSourceDirs) {
    if (/page|view|route/i.test(dir) && !directories.pages.includes(dir)) {
      directories.pages.push(dir)
    }

    if (/component|widget/i.test(dir) && !directories.components.includes(dir)) {
      directories.components.push(dir)
    }

    if (/service|api|request/i.test(dir) && !directories.api.includes(dir)) {
      directories.api.push(dir)
    }
  }

  const summaryParts = [
    frameworks.length ? frameworks.join('+') : '未识别框架',
    language.length ? language.join('+') : 'JavaScript',
    uiLibraries.length ? `UI: ${uiLibraries.join('、')}` : '',
    buildTools.length ? `构建: ${buildTools.join('、')}` : '',
  ].filter(Boolean)

  return {
    root,
    packageManager: detectPackageManager(root),
    language,
    frameworks,
    buildTools,
    uiLibraries,
    stateLibraries,
    requestLibraries,
    testTools,
    domainSignals,
    directories,
    summary: summaryParts.join('；'),
  }
}

function formatList(values: string[]): string {
  return values.length ? values.join('、') : '未识别'
}

function formatDirs(values: string[]): string {
  return values.length ? values.join('、') : '未发现'
}

export function formatProjectProfile(profile = analyzeProject()): string {
  return [
    '# 项目画像',
    '',
    `根目录：${profile.root}`,
    `摘要：${profile.summary}`,
    `包管理器：${profile.packageManager ?? '未识别'}`,
    `语言：${formatList(profile.language)}`,
    `框架：${formatList(profile.frameworks)}`,
    `构建工具：${formatList(profile.buildTools)}`,
    `UI 库：${formatList(profile.uiLibraries)}`,
    `状态管理：${formatList(profile.stateLibraries)}`,
    `请求/数据：${formatList(profile.requestLibraries)}`,
    `测试工具：${formatList(profile.testTools)}`,
    `业务信号：${formatList(profile.domainSignals)}`,
    '',
    '## 关键目录',
    `页面目录：${formatDirs(profile.directories.pages)}`,
    `组件目录：${formatDirs(profile.directories.components)}`,
    `接口目录：${formatDirs(profile.directories.api)}`,
    `路由目录：${formatDirs(profile.directories.routes)}`,
    `权限目录：${formatDirs(profile.directories.permissions)}`,
    `样式目录：${formatDirs(profile.directories.styles)}`,
  ].join('\n')
}
