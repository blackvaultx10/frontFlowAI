import type { LocalTool } from '../types.js'
import { saveMemory } from '../../utils/memoryUtils.js'
import { getOptionalStringArg } from './common.js'

const memorySaveTool: LocalTool = {
  define: {
    name: 'memory_save',
    description:
      'Save project-level and/or user-level long-term memory. Use only for durable technical preferences, project facts, and stable workflow knowledge.',
    inputSchema: {
      type: 'object',
      properties: {
        projectContent: {
          type: 'string',
          description:
            'Complete Markdown content for current project memory. Omit this field to keep project memory unchanged.',
        },
        userContent: {
          type: 'string',
          description:
            'Complete Markdown content for user-level memory. Omit this field to keep user memory unchanged.',
        },
      },
      required: [],
    },
  },
  handle(args) {
    const projectContent = getOptionalStringArg(args, 'projectContent')
    const userContent = getOptionalStringArg(args, 'userContent')

    if (projectContent === undefined && userContent === undefined) {
      return 'No memory content provided. Nothing changed.'
    }

    return saveMemory({
      ...(projectContent === undefined ? {} : { projectContent }),
      ...(userContent === undefined ? {} : { userContent }),
    })
  },
}

export default memorySaveTool
