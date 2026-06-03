import type { LocalTool } from '../types.js'
import {
  getOptionalBooleanArg,
  getOptionalNumberArg,
  getOptionalStringArg,
  getStringArg,
  truncateText,
} from './common.js'
import { debugPage } from '../../utils/debuggerUtils.js'
import { formatWorkflowState, readWorkflowState, writeWorkflowState } from '../../workflow/workflowState.js'

const debuggerPageTool: LocalTool = {
  define: {
    name: 'debugger_page',
    description:
      'Open a page with Playwright, collect console/page errors, take a screenshot, and update workflow verification state.',
    inputSchema: {
      type: 'object',
      properties: {
        url: {
          type: 'string',
          description:
            'Page URL to debug. If omitted by the model, use workflow_state.browserUrl before calling this tool.',
        },
        headless: {
          type: 'boolean',
          description: 'Run browser in headless mode. Defaults to true.',
        },
        waitMs: {
          type: 'number',
          description: 'Milliseconds to wait after network idle before screenshot. Defaults to 3000.',
        },
        fullPage: {
          type: 'boolean',
          description: 'Capture full page screenshot. Defaults to true.',
        },
      },
      required: ['url'],
    },
  },
  async handle(args) {
    const url = getOptionalStringArg(args, 'url') ?? readWorkflowState().browserUrl ?? getStringArg(args, 'url')
    const headless = getOptionalBooleanArg(args, 'headless') ?? true
    const waitMs = getOptionalNumberArg(args, 'waitMs') ?? 3000
    const fullPage = getOptionalBooleanArg(args, 'fullPage') ?? true

    const result = await debugPage({
      url,
      headless,
      waitMs,
      fullPage,
    })

    const state = writeWorkflowState({
      phase: result.success ? 'review' : 'verify',
      browserUrl: url,
      consoleErrors: result.errors,
      ...(result.screenshotPath ? { screenshotPath: result.screenshotPath } : {}),
    })

    return truncateText(
      [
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
        '## Console Logs',
        ...(result.logs.length === 0 ? ['无'] : result.logs.map((log) => `- ${log}`)),
        '',
        formatWorkflowState(state),
      ].join('\n'),
    )
  },
}

export default debuggerPageTool
