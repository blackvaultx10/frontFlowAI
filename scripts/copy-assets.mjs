import { cpSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const projectRoot = resolve(__dirname, '..')
const sourceDocs = resolve(projectRoot, 'src', 'docs')
const targetDocs = resolve(projectRoot, 'dist', 'docs')

if (!existsSync(sourceDocs)) {
  throw new Error(`source docs directory not found: ${sourceDocs}`)
}

mkdirSync(dirname(targetDocs), { recursive: true })
cpSync(sourceDocs, targetDocs, { recursive: true })

console.log(`Copied docs to ${targetDocs}`)
