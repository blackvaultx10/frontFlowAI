import type { LocalTool } from '../types.js'
import { getOptionalStringArg, getStringArg, truncateText } from './common.js'
import {
  findRequirementBlock,
  formatRequirementSummary,
  parseRequirementMarkdown,
} from '../../workflow/requirementParser.js'
import { writeWorkflowState } from '../../workflow/workflowState.js'

const requirementParseTool: LocalTool = {
  define: {
    name: 'requirement_parse',
    description:
      'Parse a Markdown requirement document, extract feature blocks and images, and save the matched block into workflow state.',
    inputSchema: {
      type: 'object',
      properties: {
        filePath: {
          type: 'string',
          description: 'Requirement Markdown file path. Relative paths are resolved from current workspace.',
        },
        userGoal: {
          type: 'string',
          description: 'User goal used to match one feature block in the requirement document.',
        },
        browserUrl: {
          type: 'string',
          description: 'Optional current browser URL for later debug and visual verification.',
        },
      },
      required: ['filePath'],
    },
  },
  handle(args) {
    const filePath = getStringArg(args, 'filePath')
    const userGoal = getOptionalStringArg(args, 'userGoal') ?? ''
    const browserUrl = getOptionalStringArg(args, 'browserUrl')
    const requirement = parseRequirementMarkdown(filePath)
    const targetBlock = findRequirementBlock(requirement, userGoal)

    writeWorkflowState({
      phase: 'clarify',
      requirementFile: requirement.filePath,
      ...(targetBlock?.title ? { targetBlock: targetBlock.title } : {}),
      ...(browserUrl ? { browserUrl } : {}),
      requirementImages: targetBlock?.images ?? [],
    })

    return truncateText(formatRequirementSummary(requirement, targetBlock))
  },
}

export default requirementParseTool
