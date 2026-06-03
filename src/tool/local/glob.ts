import { readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { minimatch } from 'minimatch'
import type { LocalTool } from '../types.js'
import {
  assertSafePath,
  getOptionalStringArg,
  getStringArg,
  ignoredDirs,
  truncateText,
  workspaceRoot,
} from './common.js'

const maxResults = 1000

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

const globTool: LocalTool = {
  define: {
    name: 'glob',
    description:
      'Find files inside the current workspace by glob pattern. Use this to inspect project structure or locate candidate files before reading.',
    inputSchema: {
      type: 'object',
      properties: {
        pattern: {
          type: 'string',
          description: "Glob pattern, for example '*.ts' or 'src/**/*.tsx'.",
        },
        search_path: {
          type: 'string',
          description: 'Optional root directory inside the workspace. Defaults to workspace root.',
        },
      },
      required: ['pattern'],
    },
  },
  handle(args) {
    const pattern = getStringArg(args, 'pattern')
    const root = assertSafePath(getOptionalStringArg(args, 'search_path') ?? '.')

    if (!statSync(root).isDirectory()) {
      return `Search path is not a directory: ${relative(workspaceRoot, root)}`
    }

    const matches: string[] = []

    for (const filePath of walkDir(root)) {
      const workspaceRelativePath = relative(workspaceRoot, filePath).replace(/\\/g, '/')
      const rootRelativePath = relative(root, filePath).replace(/\\/g, '/')

      if (
        minimatch(rootRelativePath, pattern, { matchBase: true }) ||
        minimatch(workspaceRelativePath, pattern, { matchBase: true })
      ) {
        matches.push(workspaceRelativePath)

        if (matches.length >= maxResults) {
          break
        }
      }
    }

    if (matches.length === 0) {
      return `No files matched pattern: ${pattern}`
    }

    const truncated = matches.length >= maxResults ? `\n[Results truncated at ${maxResults}]` : ''
    return truncateText(`Found ${matches.length} file(s):\n${matches.join('\n')}${truncated}`)
  },
}

export default globTool
