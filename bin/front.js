#!/usr/bin/env node
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const projectRoot = resolve(__dirname, '..')
const appPath = resolve(projectRoot, 'src', 'app.ts')
const distAppPath = resolve(projectRoot, 'dist', 'app.js')
const tsxBin = process.platform === 'win32'
  ? resolve(projectRoot, 'node_modules', '.bin', 'tsx.cmd')
  : resolve(projectRoot, 'node_modules', '.bin', 'tsx')

async function runInitCommand() {
  const distInitPath = resolve(projectRoot, 'dist', 'utils', 'projectInit.js')

  if (existsSync(distInitPath)) {
    const { formatInitResult, initFrontWorkspace } = await import(pathToFileURL(distInitPath).href)
    console.log(formatInitResult(initFrontWorkspace(process.cwd())))
    return
  }

  if (!existsSync(tsxBin)) {
    console.error(`tsx not found: ${tsxBin}`)
    console.error(`Please run "npm install" or "npm run build" in ${projectRoot}`)
    process.exit(1)
  }

  const sourceInitPath = resolve(projectRoot, 'src', 'utils', 'projectInit.ts')
  const code = [
    `import { formatInitResult, initFrontWorkspace } from ${JSON.stringify(pathToFileURL(sourceInitPath).href)};`,
    'console.log(formatInitResult(initFrontWorkspace(process.cwd())));',
  ].join('\n')
  const command = process.platform === 'win32' ? 'cmd.exe' : tsxBin
  const args = process.platform === 'win32'
    ? ['/d', '/s', '/c', tsxBin, '--eval', code]
    : ['--eval', code]

  forwardExit(spawn(command, args, {
    cwd: process.cwd(),
    env: process.env,
    shell: false,
    stdio: 'inherit',
  }))
}

function forwardExit(child) {
  child.on('exit', (code, signal) => {
    if (signal) {
      process.kill(process.pid, signal)
      return
    }

    process.exit(code ?? 0)
  })

  child.on('error', (error) => {
    console.error(error.message)
    process.exit(1)
  })
}

if (process.argv[2] === 'init') {
  await runInitCommand()
} else if (existsSync(distAppPath)) {
  forwardExit(spawn(process.execPath, [distAppPath], {
    cwd: process.cwd(),
    env: process.env,
    shell: false,
    stdio: 'inherit',
  }))
} else if (!existsSync(tsxBin)) {
  console.error(`tsx not found: ${tsxBin}`)
  console.error(`Please run "npm install" or "npm run build" in ${projectRoot}`)
  process.exit(1)
} else {
  const command = process.platform === 'win32' ? 'cmd.exe' : tsxBin
  const args = process.platform === 'win32' ? ['/d', '/s', '/c', tsxBin, appPath] : [appPath]

  forwardExit(spawn(command, args, {
    cwd: process.cwd(),
    env: process.env,
    shell: false,
    stdio: 'inherit',
  }))
}
