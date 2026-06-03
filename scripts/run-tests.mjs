import { readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'

function collectTestFiles(dir) {
  const files = []

  for (const item of readdirSync(dir)) {
    const fullPath = join(dir, item)
    const stat = statSync(fullPath)

    if (stat.isDirectory()) {
      files.push(...collectTestFiles(fullPath))
      continue
    }

    if (item.endsWith('.test.ts')) {
      files.push(fullPath)
    }
  }

  return files
}

const testFiles = collectTestFiles('tests')

if (testFiles.length === 0) {
  console.error('No test files found.')
  process.exit(1)
}

const result = spawnSync(
  process.execPath,
  ['--import', 'tsx', '--test', ...testFiles],
  {
    stdio: 'inherit',
    shell: false,
  },
)

process.exit(result.status ?? 1)
