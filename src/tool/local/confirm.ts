import { confirm } from '@inquirer/prompts'
import type { LocalTool } from '../types.js'
import { resumeEnhancedPrompt, suspendEnhancedPrompt } from '../../input/index.js'
import { getOptionalBooleanArg, getStringArg } from './common.js'
import { UserInterruptError } from '../../utils/errors.js'

const confirmTool: LocalTool = {
  define: {
    name: 'confirm',
    description:
      'Ask the user for yes/no confirmation in the terminal. Use this before destructive or risky operations.',
    inputSchema: {
      type: 'object',
      properties: {
        message: {
          type: 'string',
          description: 'Confirmation message to show to the user.',
        },
        default: {
          type: 'boolean',
          description: 'Default answer. false means no by default.',
          default: false,
        },
      },
      required: ['message'],
    },
  },
  async handle(args) {
    const message = getStringArg(args, 'message')
    const defaultValue = getOptionalBooleanArg(args, 'default') ?? false

    suspendEnhancedPrompt()

    try {
      const answer = await confirm({
        message,
        default: defaultValue,
      })

      return answer ? 'User confirmed: yes' : 'User rejected: no'
    } catch (error) {
      const message = error instanceof Error ? error.message : 'prompt cancelled'
      throw new UserInterruptError(`用户取消了确认：${message}`)
    } finally {
      resumeEnhancedPrompt()
    }
  },
}

export default confirmTool
