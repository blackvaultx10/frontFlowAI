import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, relative } from 'node:path'
import type { LocalTool } from '../types.js'
import {
  assertSafePath,
  getOptionalBooleanArg,
  getStringArg,
  truncateText,
  workspaceRoot,
} from './common.js'

const maxWriteSize = 1024 * 1024

const writeFileTool: LocalTool = {
  define: {
    name: 'write_file',
    description:
      'Write a text file inside the current workspace. It refuses sensitive paths. For existing files, set overwrite=true after user intent is clear.',
    inputSchema: {
      type: 'object',
      properties: {
        file_path: {
          type: 'string',
          description: 'Relative or absolute file path inside the current workspace.',
        },
        content: {
          type: 'string',
          description: 'Full text content to write.',
        },
        overwrite: {
          type: 'boolean',
          description: 'Required as true when replacing an existing file.',
          default: false,
        },
      },
      required: ['file_path', 'content'],
    },
  },
  handle(args) {
    const filePath = assertSafePath(getStringArg(args, 'file_path'))
    const content = getStringArg(args, 'content')
    const overwrite = getOptionalBooleanArg(args, 'overwrite') ?? false
    const relativePath = relative(workspaceRoot, filePath)

    if (content.length > maxWriteSize) {
      return `Refusing to write more than ${maxWriteSize} chars.`
    }

    if (existsSync(filePath) && !overwrite) {
      const preview = truncateText(readFileSync(filePath, 'utf8'), 2000)
      return [
        `File already exists: ${relativePath}`,
        'Set overwrite=true only after the user clearly approves replacing it.',
        '',
        'Current file preview:',
        preview,
      ].join('\n')
    }

    mkdirSync(dirname(filePath), { recursive: true })
    writeFileSync(filePath, content, 'utf8')

    return truncateText(`File written: ${relativePath}\n\nWritten content:\n${content}`)
  },
}

export default writeFileTool
