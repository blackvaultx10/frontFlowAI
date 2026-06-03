import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { RequirementImage } from './requirementParser.js'

export type WorkflowPhase = 'clarify' | 'design' | 'plan' | 'code' | 'verify' | 'review'

export type FrontendWorkflowState = {
  phase: WorkflowPhase
  requirementFile?: string
  targetBlock?: string
  browserUrl?: string
  requirementImages: RequirementImage[]
  projectType?: string
  relatedFiles: string[]
  changedFiles: string[]
  consoleErrors: string[]
  screenshotPath?: string
  visualDiff?: string
  updatedAt: string
}

const workflowStatePath = join(process.cwd(), '.front', 'workflows', 'current.json')

export function getWorkflowStatePath(): string {
  return workflowStatePath
}

export function createEmptyWorkflowState(): FrontendWorkflowState {
  return {
    phase: 'clarify',
    requirementImages: [],
    relatedFiles: [],
    changedFiles: [],
    consoleErrors: [],
    updatedAt: new Date().toISOString(),
  }
}

export function readWorkflowState(): FrontendWorkflowState {
  if (!existsSync(workflowStatePath)) {
    return createEmptyWorkflowState()
  }

  try {
    const parsed = JSON.parse(readFileSync(workflowStatePath, 'utf8')) as Partial<FrontendWorkflowState>
    return {
      ...createEmptyWorkflowState(),
      ...parsed,
      requirementImages: parsed.requirementImages ?? [],
      relatedFiles: parsed.relatedFiles ?? [],
      changedFiles: parsed.changedFiles ?? [],
      consoleErrors: parsed.consoleErrors ?? [],
    }
  } catch {
    return createEmptyWorkflowState()
  }
}

export function writeWorkflowState(
  state: Partial<FrontendWorkflowState>,
): FrontendWorkflowState {
  const current = readWorkflowState()
  const nextState: FrontendWorkflowState = {
    ...current,
    ...state,
    requirementImages: state.requirementImages ?? current.requirementImages,
    relatedFiles: state.relatedFiles ?? current.relatedFiles,
    changedFiles: state.changedFiles ?? current.changedFiles,
    consoleErrors: state.consoleErrors ?? current.consoleErrors,
    updatedAt: new Date().toISOString(),
  }

  mkdirSync(dirname(workflowStatePath), { recursive: true })
  writeFileSync(workflowStatePath, JSON.stringify(nextState, null, 2), 'utf8')

  return nextState
}

export function formatWorkflowState(state = readWorkflowState()): string {
  return [
    '# 当前前端工作流状态',
    '',
    `阶段：${state.phase}`,
    `需求文档：${state.requirementFile || '暂无'}`,
    `目标功能块：${state.targetBlock || '暂无'}`,
    `浏览器地址：${state.browserUrl || '暂无'}`,
    `项目类型：${state.projectType || '待识别'}`,
    '',
    '## 需求图片',
    ...(state.requirementImages.length === 0
      ? ['暂无']
      : state.requirementImages.map((image) => `- ${image.alt || '未命名'}：${image.absolutePath}`)),
    '',
    '## 相关文件',
    ...(state.relatedFiles.length === 0 ? ['暂无'] : state.relatedFiles.map((file) => `- ${file}`)),
    '',
    '## 已修改文件',
    ...(state.changedFiles.length === 0 ? ['暂无'] : state.changedFiles.map((file) => `- ${file}`)),
    '',
    '## 验证结果',
    `Console 错误数：${state.consoleErrors.length}`,
    `截图：${state.screenshotPath || '暂无'}`,
    `视觉对比：${state.visualDiff || '暂无'}`,
    '',
    `状态文件：${workflowStatePath}`,
  ].join('\n')
}
