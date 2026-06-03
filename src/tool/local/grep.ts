import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { minimatch } from 'minimatch'
import type { LocalTool } from '../types.js'
import {
  assertSafePath,
  getOptionalStringArg,
  getStringArg,
  ignoredDirs,
  isTextLikeFile,
  truncateText,
  workspaceRoot,
} from './common.js'

const maxFileSize = 1024 * 1024
const maxFiles = 500
const maxMatches = 100

function* walkDir(dir: string): Generator<string> {
  const entries = readdirSync(dir, { withFileTypes: true })

  for (const entry of entries) {
    const fullPath = join(dir, entry.name)

    if (entry.isDirectory()) {
      if (!ignoredDirs.has(entry.name)) {
        yield* walkDir(fullPath)
      }
      continue
    }

    if (entry.isFile()) {
      yield fullPath
    }
  }
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function createRegex(pattern: string): RegExp {
  try {
    return new RegExp(pattern, 'i')
  } catch {
    return new RegExp(escapeRegExp(pattern), 'i')
  }
}

const grepTool: LocalTool = {
  define: {
    name: 'grep',
    description:
      'Search text content across workspace files. Supports regex-like patterns, optional glob filtering, and content or file-only output.',
    inputSchema: {
      type: 'object',
      properties: {
        pattern: {
          type: 'string',
          description: 'Search pattern. Treated as regex when valid, otherwise as a literal string.',
        },
        path: {
          type: 'string',
          description: 'Optional search root inside the workspace. Defaults to workspace root.',
        },
        glob: {
          type: 'string',
          description: "Optional file filter, for example '*.ts' or 'src/**/*.tsx'.",
        },
        output_mode: {
          type: 'string',
          enum: ['files_with_matches', 'content'],
          description:
            "Use 'files_with_matches' for only paths, or 'content' for matching lines with context.",
        },
      },
      required: ['pattern'],
    },
  },
  handle(args) {
    const pattern = getStringArg(args, 'pattern')
    const root = assertSafePath(getOptionalStringArg(args, 'path') ?? '.')
    const glob = getOptionalStringArg(args, 'glob')
    const outputMode = getOptionalStringArg(args, 'output_mode') ?? 'content'

    if (!statSync(root).isDirectory()) {
      return `Search path is not a directory: ${relative(workspaceRoot, root)}`
    }

    const regex = createRegex(pattern)
    const matches: Array<string | { file: string; lines: string[] }> = []
    let scanned = 0

    for (const filePath of walkDir(root)) {
      if (scanned >= maxFiles || matches.length >= maxMatches) {
        break
      }

      const workspaceRelativePath = relative(workspaceRoot, filePath).replace(/\\/g, '/')
      const rootRelativePath = relative(root, filePath).replace(/\\/g, '/')

      if (glob && !minimatch(rootRelativePath, glob, { matchBase: true })) {
        continue
      }

      if (!isTextLikeFile(filePath) || statSync(filePath).size > maxFileSize) {
        continue
      }

      scanned += 1

      const content = readFileSync(filePath, 'utf8')

      if (outputMode === 'files_with_matches') {
        if (regex.test(content)) {
          matches.push(workspaceRelativePath)
        }
        continue
      }

      const lines = content.split(/\r?\n/)
      const matchedLines: string[] = []

      for (let index = 0; index < lines.length; index += 1) {
        regex.lastIndex = 0

        if (regex.test(lines[index] ?? '')) {
          const start = Math.max(0, index - 1)
          const end = Math.min(lines.length, index + 2)
          const context = lines
            .slice(start, end)
            .map((line, lineIndex) => `${start + lineIndex + 1}: ${line}`)
            .join('\n')
          matchedLines.push(context)
        }
      }

      if (matchedLines.length > 0) {
        matches.push({
          file: workspaceRelativePath,
          lines: matchedLines,
        })
      }
    }

    if (matches.length === 0) {
      return `No matches found. Scanned ${scanned} file(s).`
    }

    if (outputMode === 'files_with_matches') {
      return truncateText(`Found ${matches.length} matching file(s). Scanned ${scanned} file(s):\n${matches.join('\n')}`)
    }

    const parts = [`Found ${matches.length} matching file(s). Scanned ${scanned} file(s).`]

    for (const match of matches) {
      if (typeof match === 'string') {
        parts.push(match)
      } else {
        parts.push(`\n--- ${match.file} ---`)
        parts.push(match.lines.join('\n...\n'))
      }
    }

    return truncateText(parts.join('\n'))
  },
}

export default grepTool
