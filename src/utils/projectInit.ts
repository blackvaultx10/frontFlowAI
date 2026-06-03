import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

export type InitResult = {
  created: string[]
  skipped: string[]
}

const settingsExample = {
  provider: 'kimi-code-anthropic',
  apiKey: '替换为你的 Kimi Code 接口密钥',
  baseURL: 'https://api.kimi.com/coding/',
  model: 'kimi-for-coding',
  ragEnabled: false,
  embeddingApiKey: '替换为支持 embedding 的接口密钥',
  embeddingBaseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
  embeddingModel: 'text-embedding-v4',
  mcpServer: {
    'chrome-devtools': {
      type: 'stdio',
      command: process.platform === 'win32' ? 'npx.cmd' : 'npx',
      args: ['-y', 'chrome-devtools-mcp@latest', '--headless=true'],
      env: {},
    },
  },
}

const starterFiles: Array<{ content: string; path: string }> = [
  {
    path: '.front/settings.example.json',
    content: `${JSON.stringify(settingsExample, null, 2)}\n`,
  },
  {
    path: '.front/memory/memory.md',
    content: '',
  },
  {
    path: '.front/rules/frontend-basic.md',
    content: [
      '---',
      'paths:',
      '  - "src/**/*.{ts,tsx,js,jsx,vue}"',
      'triggers:',
      '  - "页面"',
      '  - "组件"',
      '---',
      '',
      '# 前端基础规则',
      '',
      '- 优先复用项目已有组件、请求封装、路由和权限模式。',
      '- 修改 TypeScript 后运行类型检查。',
      '- 涉及用户可见行为变更时补充验证说明。',
      '',
    ].join('\n'),
  },
  {
    path: '.front/skills/frontend-implement/SKILL.md',
    content: [
      '---',
      'name: frontend-implement',
      'description: 根据需求在前端项目中定位、实现并验证页面或组件改动。',
      '---',
      '',
      '# Frontend Implement',
      '',
      '1. 先识别项目技术栈、路由、页面目录、接口封装和组件库。',
      '2. 修改前说明将要触达的文件和验证方式。',
      '3. 实现后运行类型检查、相关测试或浏览器验证。',
      '4. 输出变更摘要、验证结果和残留风险。',
      '',
    ].join('\n'),
  },
  {
    path: '.front/doc/README.md',
    content: [
      '# 项目知识库',
      '',
      '把团队规范、接口说明、页面规范、组件库用法等文档放到这里。',
      '启用 RAG 后可运行 `/rag:index` 建立本地索引。',
      '',
    ].join('\n'),
  },
]

function writeIfMissing(root: string, filePath: string, content: string, result: InitResult): void {
  const targetPath = join(root, filePath)

  if (existsSync(targetPath)) {
    result.skipped.push(filePath)
    return
  }

  mkdirSync(dirname(targetPath), { recursive: true })
  writeFileSync(targetPath, content, 'utf8')
  result.created.push(filePath)
}

export function initFrontWorkspace(root = process.cwd()): InitResult {
  const result: InitResult = {
    created: [],
    skipped: [],
  }

  for (const dir of ['.front', '.front/commands', '.front/doc', '.front/memory', '.front/rules', '.front/skills', '.front/workflows']) {
    const targetDir = join(root, dir)

    if (existsSync(targetDir)) {
      result.skipped.push(dir)
      continue
    }

    mkdirSync(targetDir, { recursive: true })
    result.created.push(dir)
  }

  for (const file of starterFiles) {
    writeIfMissing(root, file.path, file.content, result)
  }

  return result
}

export function formatInitResult(result: InitResult): string {
  return [
    '# frontFlowAI 初始化结果',
    '',
    `创建：${result.created.length}`,
    ...result.created.map((item) => `- ${item}`),
    '',
    `已存在，跳过：${result.skipped.length}`,
    ...result.skipped.map((item) => `- ${item}`),
  ].join('\n')
}
