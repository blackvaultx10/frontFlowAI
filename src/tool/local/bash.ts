import { execFile } from 'node:child_process'
import { platform } from 'node:os'
import { promisify } from 'node:util'
import type { LocalTool } from '../types.js'
import {
  assertInsideWorkspace,
  getOptionalStringArg,
  getStringArg,
  truncateText,
  workspaceRoot,
} from './common.js'

const execFileAsync = promisify(execFile)
const timeoutMs = 20_000
const maxBuffer = 1024 * 1024

const dangerousCommandPatterns = [
  /\brm\s+(-[^\s]*r|-[^\s]*f|--recursive|--force)/i,
  /\bdel\s+\/[fsq]/i,
  /\brmdir\s+\/s/i,
  /\bRemove-Item\b.*\s-(Recurse|Force)\b/i,
  /\bgit\s+reset\s+--hard\b/i,
  /\bgit\s+clean\s+-[^\s]*f/i,
  /\bformat\b/i,
  /\bshutdown\b/i,
  /\brestart-computer\b/i,
  /\bstop-computer\b/i,
  /\bcurl\b.*\|\s*(sh|bash|powershell|pwsh)/i,
  /\biwr\b.*\|\s*(iex|Invoke-Expression)/i,
]

function assertSafeCommand(command: string): void {
  const matched = dangerousCommandPatterns.find((pattern) => pattern.test(command))

  if (matched) {
    throw new Error(`Command blocked by safety rule: ${matched}`)
  }
}

async function runCommand(command: string, cwd: string): Promise<{ stderr: string; stdout: string }> {
  if (platform() === 'win32') {
    const { stderr, stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', command],
      {
        cwd,
        encoding: 'utf8',
        maxBuffer,
        timeout: timeoutMs,
        windowsHide: true,
      },
    )

    return {
      stderr,
      stdout,
    }
  }

  const { stderr, stdout } = await execFileAsync('/bin/sh', ['-lc', command], {
    cwd,
    encoding: 'utf8',
    maxBuffer,
    timeout: timeoutMs,
  })

  return {
    stderr,
    stdout,
  }
}

const bashTool: LocalTool = {
  define: {
    name: 'bash',
    description:
      'Run a shell command when other tools cannot solve the task. Commands run inside the workspace, time out after 20 seconds, and obvious destructive commands are blocked.',
    inputSchema: {
      type: 'object',
      properties: {
        command: {
          type: 'string',
          description:
            'Command to execute. On Windows it runs through PowerShell; on macOS/Linux through /bin/sh.',
        },
        cwd: {
          type: 'string',
          description: 'Optional working directory inside the workspace.',
        },
      },
      required: ['command'],
    },
  },
  async handle(args) {
    const command = getStringArg(args, 'command')
    const cwd = assertInsideWorkspace(getOptionalStringArg(args, 'cwd') ?? workspaceRoot)

    assertSafeCommand(command)

    try {
      const { stderr, stdout } = await runCommand(command, cwd)
      const output = [stdout, stderr].filter(Boolean).join('\n')
      return truncateText(output ? `Command succeeded:\n${output}` : 'Command succeeded with no output.')
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown command execution error'
      return truncateText(`Command failed: ${message}`)
    }
  },
}

export default bashTool
