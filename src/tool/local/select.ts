import { select } from '@inquirer/prompts'
import type { LocalTool } from '../types.js'
import { resumeEnhancedPrompt, suspendEnhancedPrompt } from '../../input/index.js'
import { getStringArg } from './common.js'
import { UserInterruptError } from '../../utils/errors.js'

type Choice = {
  name: string
  value: string
}

function getChoices(args: Record<string, unknown>): Choice[] {
  const value = args.choices

  if (!Array.isArray(value) || value.length === 0) {
    throw new Error('choices must be a non-empty array')
  }

  return value.map((item) => {
    if (
      typeof item !== 'object' ||
      item === null ||
      typeof (item as Choice).name !== 'string' ||
      typeof (item as Choice).value !== 'string'
    ) {
      throw new Error('each choice must include string name and value')
    }

    return {
      name: (item as Choice).name,
      value: (item as Choice).value,
    }
  })
}

const selectTool: LocalTool = {
  define: {
    name: 'select',
    description:
      'Ask the user to choose one option from a terminal list. Use this when a workflow has multiple valid paths.',
    inputSchema: {
      type: 'object',
      properties: {
        message: {
          type: 'string',
          description: 'Prompt message shown to the user.',
        },
        choices: {
          type: 'array',
          description: 'Options. Each item must include name and value.',
          items: {
            type: 'object',
            properties: {
              name: {
                type: 'string',
              },
              value: {
                type: 'string',
              },
            },
            required: ['name', 'value'],
          },
        },
      },
      required: ['message', 'choices'],
    },
  },
  async handle(args) {
    const message = getStringArg(args, 'message')
    const choices = getChoices(args)

    suspendEnhancedPrompt()

    try {
      const answer = await select({
        message,
        choices,
      })

      return `User selected: ${answer}`
    } catch (error) {
      const message = error instanceof Error ? error.message : 'prompt cancelled'
      throw new UserInterruptError(`用户取消了选择：${message}`)
    } finally {
      resumeEnhancedPrompt()
    }
  },
}

export default selectTool
