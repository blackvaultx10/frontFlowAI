import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import type { LocalTool } from '../types.js'

function isInside(parent: string, child: string): boolean {
  const relativePath = child.slice(parent.length)
  return child === parent || relativePath.startsWith('\\') || relativePath.startsWith('/')
}

function getStringArg(args: Record<string, unknown>, name: string): string {
  const value = args[name]

  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`Missing argument: ${name}`)
  }

  return value
}

function assertSkillPath(skillPath: string): string {
  const fullPath = realpathSync(resolve(skillPath))
  const userSkillsDir = join(process.env.USERPROFILE ?? '', '.front', 'skills')
  const projectSkillsDir = join(process.cwd(), '.front', 'skills')
  const allowedRoots = [userSkillsDir, projectSkillsDir]
    .filter(Boolean)
    .filter((root) => existsSync(root))
    .map((root) => realpathSync(root))

  const isAllowed = allowedRoots.some((root) => isInside(root, fullPath))

  if (!isAllowed || basename(fullPath) !== 'SKILL.md' || basename(dirname(fullPath)) === '') {
    throw new Error('Only SKILL.md files under .front/skills can be read.')
  }

  return fullPath
}

const readSkillTool: LocalTool = {
  define: {
    name: 'read_skill',
    description: 'Read the full content of a skill file when the current user request needs that skill.',
    inputSchema: {
      type: 'object',
      properties: {
        skillPath: {
          type: 'string',
          description: 'Absolute path of the SKILL.md file to read.',
        },
      },
      required: ['skillPath'],
    },
  },
  handle(args) {
    const skillPath = getStringArg(args, 'skillPath')
    const fullPath = assertSkillPath(skillPath)
    const content = readFileSync(fullPath, 'utf8').replace(/^\uFEFF/, '')

    return `Skill file content:\n\n${content}`
  },
}

export default readSkillTool
