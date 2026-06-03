import { readFileSync, statSync } from 'node:fs'
import { relative } from 'node:path'
import type { LocalTool } from '../types.js'
import {
  assertSafePath,
  getOptionalNumberArg,
  getStringArg,
  isTextLikeFile,
  pathExistsAsFile,
  truncateText,
  workspaceRoot,
} from './common.js'

const maxReadSize = 1024 * 1024

const readFileTool: LocalTool = {
  define: {
    name: 'read_file',
    description:
      'Read a text file inside the current workspace. Supports optional 1-based line offset and line limit. Use this before editing a file.',
    inputSchema: {
      type: 'object',
      properties: {
        file_path: {
          type: 'string',
          description: 'Relative or absolute file path inside the current workspace.',
        },
        offset: {
          type: 'integer',
          description: '1-based start line. Defaults to 1.',
        },
        limit: {
          type: 'integer',
          description: 'Maximum number of lines to return. Defaults to the rest of the file.',
        },
      },
      required: ['file_path'],
    },
  },
  handle(args) {
    const filePath = assertSafePath(getStringArg(args, 'file_path'))
    const offset = Math.max(1, Math.floor(getOptionalNumberArg(args, 'offset') ?? 1))
    const limitValue = getOptionalNumberArg(args, 'limit')
    const limit = limitValue === undefined ? undefined : Math.max(1, Math.floor(limitValue))

    if (!pathExistsAsFile(filePath)) {
      return `File does not exist: ${relative(workspaceRoot, filePath)}`
    }

    if (!isTextLikeFile(filePath)) {
      return `Refusing to read likely binary file: ${relative(workspaceRoot, filePath)}`
    }

    const stat = statSync(filePath)

    if (stat.size > maxReadSize) {
      return `File is larger than ${maxReadSize} bytes. Use grep or a smaller range instead.`
    }

    const content = readFileSync(filePath, 'utf8')
    const lines = content.split(/\r?\n/)
    const startIndex = offset - 1

    if (startIndex >= lines.length) {
      return `File has ${lines.length} lines. Requested offset ${offset} is out of range.`
    }

    const endIndex = limit ? Math.min(lines.length, startIndex + limit) : lines.length
    const selectedLines = lines.slice(startIndex, endIndex)
    const result = selectedLines.map((line, index) => `${offset + index}: ${line}`).join('\n')

    return truncateText(result)
  },
}

export default readFileTool
