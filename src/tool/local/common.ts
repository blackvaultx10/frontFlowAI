import { existsSync, statSync } from 'node:fs'
import { isAbsolute, relative, resolve } from 'node:path'

export const workspaceRoot = process.cwd()

const sensitivePathPatterns = [
  /(^|[\\/])\.env($|[\\/.\w-])/i,
  /(^|[\\/])\.front[\\/]settings\.json$/i,
  /(^|[\\/])settings\.json$/i,
  /(^|[\\/])id_rsa$/i,
  /(^|[\\/])id_ed25519$/i,
  /\.(pem|key|p12|pfx)$/i,
]

const binaryExtensions = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.bmp',
  '.ico',
  '.mp3',
  '.mp4',
  '.wav',
  '.avi',
  '.mov',
  '.zip',
  '.rar',
  '.7z',
  '.tar',
  '.gz',
  '.exe',
  '.dll',
  '.so',
  '.dylib',
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.woff',
  '.woff2',
  '.ttf',
  '.eot',
])

export const ignoredDirs = new Set([
  'node_modules',
  '.git',
  '.svn',
  '.hg',
  'dist',
  'build',
  '.next',
  '.nuxt',
  'coverage',
  '.cache',
  '.output',
])

export function getStringArg(args: Record<string, unknown>, name: string): string {
  const value = args[name]

  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`Missing argument: ${name}`)
  }

  return value
}

export function getOptionalStringArg(
  args: Record<string, unknown>,
  name: string,
): string | undefined {
  const value = args[name]

  if (value === undefined || value === null || value === '') {
    return undefined
  }

  if (typeof value !== 'string') {
    throw new Error(`Argument must be a string: ${name}`)
  }

  return value
}

export function getOptionalNumberArg(
  args: Record<string, unknown>,
  name: string,
): number | undefined {
  const value = args[name]

  if (value === undefined || value === null || value === '') {
    return undefined
  }

  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`Argument must be a number: ${name}`)
  }

  return value
}

export function getOptionalBooleanArg(
  args: Record<string, unknown>,
  name: string,
): boolean | undefined {
  const value = args[name]

  if (value === undefined || value === null || value === '') {
    return undefined
  }

  if (typeof value !== 'boolean') {
    throw new Error(`Argument must be a boolean: ${name}`)
  }

  return value
}

export function assertInsideWorkspace(pathValue: string): string {
  const fullPath = resolve(workspaceRoot, pathValue)
  const relativePath = relative(workspaceRoot, fullPath)
  const isInside = relativePath === '' || (!relativePath.startsWith('..') && !isAbsolute(relativePath))

  if (!isInside) {
    throw new Error(`Path is outside workspace: ${pathValue}`)
  }

  return fullPath
}

export function assertSafePath(pathValue: string): string {
  const fullPath = assertInsideWorkspace(pathValue)
  const normalized = fullPath.replace(/\\/g, '/')

  if (sensitivePathPatterns.some((pattern) => pattern.test(normalized))) {
    throw new Error(`Sensitive path is blocked: ${pathValue}`)
  }

  return fullPath
}

export function isTextLikeFile(filePath: string): boolean {
  const extension = filePath.slice(filePath.lastIndexOf('.')).toLowerCase()
  return !binaryExtensions.has(extension)
}

export function pathExistsAsFile(filePath: string): boolean {
  return existsSync(filePath) && statSync(filePath).isFile()
}

export function truncateText(text: string, maxLength = 12000): string {
  if (text.length <= maxLength) {
    return text
  }

  return `${text.slice(0, maxLength)}\n\n[Output truncated: ${text.length - maxLength} more chars]`
}
