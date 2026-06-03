import type { LocalTool } from '../types.js'
import { getOptionalStringArg } from './common.js'
import {
  formatWorkflowState,
  readWorkflowState,
  writeWorkflowState,
  type WorkflowPhase,
} from '../../workflow/workflowState.js'

const phases = new Set<WorkflowPhase>(['clarify', 'design', 'plan', 'code', 'verify', 'review'])

function getOptionalStringListArg(
  args: Record<string, unknown>,
  name: string,
): string[] | undefined {
  const value = args[name]

  if (value === undefined || value === null || value === '') {
    return undefined
  }

  if (Array.isArray(value)) {
    const items = value.filter((item): item is string => typeof item === 'string' && Boolean(item.trim()))
    return items.map((item) => item.trim())
  }

  if (typeof value === 'string') {
    return value
      .split(/\r?\n|,/)
      .map((item) => item.trim())
      .filter(Boolean)
  }

  throw new Error(`Argument must be a string or string[]: ${name}`)
}

const workflowStateTool: LocalTool = {
  define: {
    name: 'workflow_state',
    description:
      'Read or update current frontend Superpowers workflow state, including phase, browser URL, changed files, screenshot and visual diff.',
    inputSchema: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['show', 'update'],
          description: 'show reads current state; update merges provided fields into state.',
        },
        phase: {
          type: 'string',
          enum: Array.from(phases),
        },
        browserUrl: {
          type: 'string',
        },
        screenshotPath: {
          type: 'string',
        },
        visualDiff: {
          type: 'string',
        },
        relatedFiles: {
          type: 'array',
          items: {
            type: 'string',
          },
          description: 'Files related to the current workflow.',
        },
        changedFiles: {
          type: 'array',
          items: {
            type: 'string',
          },
          description: 'Files changed during the current workflow.',
        },
        consoleErrors: {
          type: 'array',
          items: {
            type: 'string',
          },
          description: 'Console or page errors collected during verification.',
        },
      },
      required: [],
    },
  },
  handle(args) {
    const action = getOptionalStringArg(args, 'action') ?? 'show'

    if (action !== 'update') {
      return formatWorkflowState(readWorkflowState())
    }

    const phase = getOptionalStringArg(args, 'phase')
    const browserUrl = getOptionalStringArg(args, 'browserUrl')
    const screenshotPath = getOptionalStringArg(args, 'screenshotPath')
    const visualDiff = getOptionalStringArg(args, 'visualDiff')
    const relatedFiles = getOptionalStringListArg(args, 'relatedFiles')
    const changedFiles = getOptionalStringListArg(args, 'changedFiles')
    const consoleErrors = getOptionalStringListArg(args, 'consoleErrors')

    if (phase && !phases.has(phase as WorkflowPhase)) {
      throw new Error(`Invalid workflow phase: ${phase}`)
    }

    const state = writeWorkflowState({
      ...(phase ? { phase: phase as WorkflowPhase } : {}),
      ...(browserUrl ? { browserUrl } : {}),
      ...(screenshotPath ? { screenshotPath } : {}),
      ...(visualDiff ? { visualDiff } : {}),
      ...(relatedFiles ? { relatedFiles } : {}),
      ...(changedFiles ? { changedFiles } : {}),
      ...(consoleErrors ? { consoleErrors } : {}),
    })

    return formatWorkflowState(state)
  },
}

export default workflowStateTool
