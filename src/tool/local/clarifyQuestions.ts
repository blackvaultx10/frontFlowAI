import { input, select } from '@inquirer/prompts'
import type { LocalTool } from '../types.js'
import { resumeEnhancedPrompt, suspendEnhancedPrompt } from '../../input/index.js'
import { UserInterruptError } from '../../utils/errors.js'

type ClarifyQuestion = {
  allowExtra?: boolean
  options: string[]
  question: string
  title: string
}

function getQuestions(args: Record<string, unknown>): ClarifyQuestion[] {
  const value = args.questions

  if (!Array.isArray(value) || value.length === 0) {
    throw new Error('questions must be a non-empty array')
  }

  return value.map((item) => {
    if (typeof item !== 'object' || item === null) {
      throw new Error('each question must be an object')
    }

    const question = item as Partial<ClarifyQuestion>

    if (
      typeof question.title !== 'string' ||
      typeof question.question !== 'string' ||
      !Array.isArray(question.options) ||
      question.options.some((option) => typeof option !== 'string')
    ) {
      throw new Error('each question must include title, question and string[] options')
    }

    return {
      title: question.title,
      question: question.question,
      options: question.options,
      allowExtra: question.allowExtra ?? true,
    }
  })
}

const clarifyQuestionsTool: LocalTool = {
  define: {
    name: 'clarify_questions',
    description:
      'Ask multiple clarification questions. Each question provides selectable options and an optional free-text supplement.',
    inputSchema: {
      type: 'object',
      properties: {
        questions: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title: {
                type: 'string',
                description: 'Short question title.',
              },
              question: {
                type: 'string',
                description: 'Full question shown to the user.',
              },
              options: {
                type: 'array',
                items: {
                  type: 'string',
                },
                description: 'Selectable options.',
              },
              allowExtra: {
                type: 'boolean',
                description: 'Whether to ask for optional extra text after selection. Defaults to true.',
              },
            },
            required: ['title', 'question', 'options'],
          },
        },
      },
      required: ['questions'],
    },
  },
  async handle(args) {
    const questions = getQuestions(args)
    const answers: Array<{
      extra: string
      question: string
      selected: string
      title: string
    }> = []

    suspendEnhancedPrompt()

    try {
      for (const question of questions) {
        const selected = await select({
          message: `${question.title}：${question.question}`,
          choices: question.options.map((option) => ({
            name: option,
            value: option,
          })),
        })

        const extra = question.allowExtra
          ? await input({
              message: '补充说明（可留空）：',
              required: false,
            })
          : ''

        answers.push({
          title: question.title,
          question: question.question,
          selected,
          extra,
        })
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'prompt cancelled'
      throw new UserInterruptError(`用户取消了澄清问题：${message}`)
    } finally {
      resumeEnhancedPrompt()
    }

    return [
      '# 用户澄清结果',
      '',
      '```json',
      JSON.stringify({ answers }, null, 2),
      '```',
    ].join('\n')
  },
}

export default clarifyQuestionsTool
