import { existsSync } from 'node:fs'
import { getProjectProfile } from '../utils/contextRead.js'
import { debugPage } from '../utils/debuggerUtils.js'
import {
  findRequirementBlock,
  formatRequirementSummary,
  getImplementationBlocks,
  parseRequirementMarkdown,
} from './requirementParser.js'
import { formatWorkflowState, readWorkflowState, writeWorkflowState } from './workflowState.js'

function requireArgument(value: string, usage: string): string {
  if (!value.trim()) {
    throw new Error(`缺少参数。用法：${usage}`)
  }

  return value.trim()
}

export function parseSpecCommand(input: string): string {
  const specPath = requireArgument(input, '/spec:parse <需求文档路径> [功能关键词]')
  const requirement = parseRequirementMarkdown(specPath)
  const targetBlock = findRequirementBlock(requirement, input)
  const state = writeWorkflowState({
    phase: 'clarify',
    requirementFile: requirement.filePath,
    ...(targetBlock?.title ? { targetBlock: targetBlock.title } : {}),
    requirementImages: targetBlock?.images ?? [],
    projectType: getProjectProfile(),
  })

  return [formatRequirementSummary(requirement, targetBlock), '', formatWorkflowState(state)].join('\n\n')
}

export function planSpecCommand(input: string): string {
  const specPath = requireArgument(input, '/spec:plan <需求文档路径> [功能关键词]')
  const requirement = parseRequirementMarkdown(specPath)
  const targetBlock = findRequirementBlock(requirement, input)
  const implementationBlocks = getImplementationBlocks(requirement)
  const plannedBlocks = targetBlock ? [targetBlock] : implementationBlocks
  const state = writeWorkflowState({
    phase: 'plan',
    requirementFile: requirement.filePath,
    ...(targetBlock?.title ? { targetBlock: targetBlock.title } : {}),
    requirementImages: targetBlock?.images ?? [],
    projectType: getProjectProfile(),
  })

  return [
    '# 前端实现计划',
    '',
    `需求文档：${requirement.filePath}`,
    `目标：${targetBlock?.title ?? `全部可实现功能块（${plannedBlocks.length} 个）`}`,
    '',
    '## 实现范围',
    ...plannedBlocks.map((block, index) => `${index + 1}. ${block.title}`),
    '',
    '## 建议步骤',
    '1. 使用 `/files:search <页面/模块关键词>` 定位页面、路由、service 和组件。',
    '2. 读取相关文件，确认项目现有写法、组件库和接口封装。',
    '3. 按需求逐项修改代码，并记录 changedFiles 到工作流状态。',
    '4. 运行类型检查、相关测试或 `/workflow:debug` 做浏览器验收。',
    '5. 输出变更摘要、验证结果和残留风险。',
    '',
    '## 验证建议',
    '- TypeScript 项目：运行 `npm run typecheck`。',
    '- 有测试时：运行相关测试或 `npm test`。',
    '- 页面变更：设置 `/workflow:url <页面地址>` 后运行 `/spec:verify`。',
    '',
    formatWorkflowState(state),
  ].join('\n')
}

export async function verifySpecCommand(input: string): Promise<string> {
  const explicitUrl = input.trim()
  const state = readWorkflowState()
  const url = explicitUrl || state.browserUrl

  if (!url) {
    return '缺少页面地址。请先运行 `/workflow:url <页面地址>`，或直接运行 `/spec:verify <页面地址>`。'
  }

  if (!/^https?:\/\//i.test(url) && !existsSync(url)) {
    return `页面地址格式不正确：${url}`
  }

  const result = await debugPage({ url })
  const nextState = writeWorkflowState({
    phase: result.success ? 'review' : 'verify',
    browserUrl: url,
    consoleErrors: result.errors,
    ...(result.screenshotPath ? { screenshotPath: result.screenshotPath } : {}),
    visualDiff: result.success ? '通过基础浏览器检查' : '存在错误，请查看 Console',
  })

  return [
    '# 前端验收结果',
    '',
    `地址：${result.url}`,
    `状态：${result.success ? '通过' : '失败'}`,
    `消息：${result.message}`,
    `截图：${result.screenshotPath || '暂无'}`,
    '',
    '## Console Errors',
    ...(result.errors.length === 0 ? ['无'] : result.errors.map((error) => `- ${error}`)),
    '',
    formatWorkflowState(nextState),
  ].join('\n')
}
