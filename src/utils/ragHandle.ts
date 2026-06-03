import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, extname, join, relative } from 'node:path'
import * as lancedb from '@lancedb/lancedb'
import mammoth from 'mammoth'
import OpenAI from 'openai'

type RagDocument = {
  path: string
  scope: RagScope
  content: string
}

type RagRecord = {
  vector: number[]
  text: string
  path: string
  scope: RagScope
}

type RagScope = 'current' | 'user'

type Settings = {
  apiKey?: string
  baseURL?: string
  embeddingApiKey?: string
  embeddingBaseURL?: string
  embeddingModel?: string
  provider?: string
}

type SearchResult = {
  path: string
  score?: number | undefined
  scope: RagScope
  text: string
}

export type RagStatus = {
  currentDbExists: boolean
  currentDocCount: number
  currentFiles: string[]
  userDbExists: boolean
  userDocCount: number
  userFiles: string[]
}

const allowedExtensions = new Set(['.md', '.txt', '.docx'])
const tableName = 'doc-table'
const maxFileSize = 2 * 1024 * 1024
const chunkSize = 800
const chunkOverlap = 120
const defaultEmbeddingModel = 'text-embedding-v4'

function readSettings(): Settings {
  const settingsPaths = [
    join(process.cwd(), '.front', 'settings.json'),
    join(homedir(), '.front', 'settings.json'),
  ]

  for (const settingsPath of settingsPaths) {
    if (!existsSync(settingsPath)) {
      continue
    }

    try {
      return JSON.parse(readFileSync(settingsPath, 'utf8').replace(/^\uFEFF/, '')) as Settings
    } catch {
      return {}
    }
  }

  return {}
}

function getDocDir(scope: RagScope): string {
  return scope === 'user' ? join(homedir(), '.front', 'doc') : join(process.cwd(), '.front', 'doc')
}

function getDbPath(scope: RagScope): string {
  return scope === 'user'
    ? join(homedir(), '.front', 'lancedb-data')
    : join(process.cwd(), '.front', 'lancedb-data')
}

function getEmbeddingClient(): { client: OpenAI; model: string } {
  const settings = readSettings()
  const explicitEmbeddingApiKey = settings.embeddingApiKey ?? process.env.EMBEDDING_API_KEY
  const explicitEmbeddingBaseURL = settings.embeddingBaseURL ?? process.env.EMBEDDING_BASE_URL
  const shouldAvoidChatKey =
    settings.provider === 'kimi-code-anthropic' && !explicitEmbeddingApiKey && !process.env.OPENAI_API_KEY
  const apiKey =
    explicitEmbeddingApiKey ??
    (shouldAvoidChatKey ? undefined : settings.apiKey) ??
    process.env.OPENAI_API_KEY ??
    process.env.DASHSCOPE_API_KEY
  const baseURL =
    explicitEmbeddingBaseURL ??
    (settings.provider === 'kimi-code-anthropic' ? undefined : settings.baseURL) ??
    process.env.OPENAI_BASE_URL
  const model = settings.embeddingModel ?? process.env.EMBEDDING_MODEL ?? defaultEmbeddingModel

  if (!apiKey) {
    throw new Error('Missing embedding API key. Configure embeddingApiKey/apiKey or env vars.')
  }

  return {
    client: new OpenAI({
      apiKey,
      ...(baseURL ? { baseURL } : {}),
    }),
    model,
  }
}

export function getRagFiles(scope: RagScope): string[] {
  const dir = getDocDir(scope)

  if (!existsSync(dir)) {
    return []
  }

  return readdirSync(dir)
    .map((name) => join(dir, name))
    .filter((filePath) => {
      if (!statSync(filePath).isFile()) {
        return false
      }

      const extension = extname(filePath).toLowerCase()
      const stat = statSync(filePath)
      return allowedExtensions.has(extension) && stat.size <= maxFileSize
    })
}

async function readRagFile(filePath: string, scope: RagScope): Promise<RagDocument> {
  const extension = extname(filePath).toLowerCase()
  const content =
    extension === '.docx'
      ? (await mammoth.extractRawText({ path: filePath })).value
      : readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '')

  return {
    path: filePath,
    scope,
    content,
  }
}

export async function readAllRagDocuments(): Promise<RagDocument[]> {
  const scopes: RagScope[] = ['user', 'current']
  const documents: RagDocument[] = []

  for (const scope of scopes) {
    const files = getRagFiles(scope)
    const docs = await Promise.all(files.map((filePath) => readRagFile(filePath, scope)))
    documents.push(...docs.filter((doc) => doc.content.trim()))
  }

  return documents
}

function splitText(text: string): string[] {
  const normalized = text.replace(/\r\n/g, '\n').trim()

  if (!normalized) {
    return []
  }

  const chunks: string[] = []
  let start = 0

  while (start < normalized.length) {
    const hardEnd = Math.min(start + chunkSize, normalized.length)
    const windowText = normalized.slice(start, hardEnd)
    const preferredBreak = Math.max(
      windowText.lastIndexOf('\n\n'),
      windowText.lastIndexOf('\n'),
      windowText.lastIndexOf('。'),
      windowText.lastIndexOf('. '),
    )
    const end = preferredBreak > chunkSize * 0.5 ? start + preferredBreak + 1 : hardEnd
    const chunk = normalized.slice(start, end).trim()

    if (chunk) {
      chunks.push(chunk)
    }

    if (end >= normalized.length) {
      break
    }

    start = Math.max(end - chunkOverlap, start + 1)
  }

  return chunks
}

async function embedText(text: string): Promise<number[]> {
  const { client, model } = getEmbeddingClient()
  const response = await client.embeddings.create({
    model,
    input: text,
  })
  const embedding = response.data[0]?.embedding

  if (!embedding) {
    throw new Error('Embedding API returned no vector.')
  }

  return embedding
}

async function documentsToRecords(documents: RagDocument[]): Promise<RagRecord[]> {
  const records: RagRecord[] = []

  for (const document of documents) {
    const chunks = splitText(document.content)

    for (const chunk of chunks) {
      const text = [
        `来源：${relative(process.cwd(), document.path) || basename(document.path)}`,
        `范围：${document.scope}`,
        '',
        chunk,
      ].join('\n')
      const vector = await embedText(text)

      records.push({
        vector,
        text,
        path: document.path,
        scope: document.scope,
      })
    }
  }

  return records
}

async function replaceScopeTable(scope: RagScope, records: RagRecord[]): Promise<void> {
  if (records.length === 0) {
    return
  }

  const dbPath = getDbPath(scope)
  mkdirSync(dbPath, { recursive: true })

  const db = await lancedb.connect(dbPath)
  const tableNames = await db.tableNames()

  if (tableNames.includes(tableName)) {
    await db.dropTable(tableName)
  }

  await db.createTable(tableName, records)
}

export async function indexRagDocuments(): Promise<string> {
  const documents = await readAllRagDocuments()

  if (documents.length === 0) {
    return '未找到知识库文档。请把 .md/.txt/.docx 放到 .front/doc 或 ~/.front/doc。'
  }

  const records = await documentsToRecords(documents)
  const userRecords = records.filter((record) => record.scope === 'user')
  const currentRecords = records.filter((record) => record.scope === 'current')

  await replaceScopeTable('user', userRecords)
  await replaceScopeTable('current', currentRecords)

  return [
    'RAG 索引完成。',
    `文档数：${documents.length}`,
    `切片数：${records.length}`,
    `用户级切片：${userRecords.length}`,
    `项目级切片：${currentRecords.length}`,
  ].join('\n')
}

async function searchScope(scope: RagScope, vector: number[], limit: number): Promise<SearchResult[]> {
  const dbPath = getDbPath(scope)

  if (!existsSync(dbPath)) {
    return []
  }

  const db = await lancedb.connect(dbPath)
  const tableNames = await db.tableNames()

  if (!tableNames.includes(tableName)) {
    return []
  }

  const table = await db.openTable(tableName)
  const results = (await table.search(vector).limit(limit).toArray()) as Array<
    RagRecord & { _distance?: number; _score?: number }
  >

  return results.map((result) => ({
    path: result.path,
    scope: result.scope,
    text: result.text,
    score: result._score ?? result._distance,
  }))
}

export async function searchLocalVector(queryText: string, limit = 4): Promise<SearchResult[]> {
  if (!queryText.trim()) {
    return []
  }

  const vector = await embedText(queryText)
  const [currentResults, userResults] = await Promise.all([
    searchScope('current', vector, limit),
    searchScope('user', vector, limit),
  ])

  return [...currentResults, ...userResults].slice(0, limit)
}

export function formatRagResults(results: SearchResult[]): string {
  if (results.length === 0) {
    return ''
  }

  return results
    .map((result, index) =>
      [
        `## 参考资料 ${index + 1}`,
        `来源：${result.path}`,
        `范围：${result.scope}`,
        result.score === undefined ? '' : `相关度：${result.score}`,
        '',
        result.text,
      ]
        .filter(Boolean)
        .join('\n'),
    )
    .join('\n\n')
}

export function getRagStatus(): RagStatus {
  const currentFiles = getRagFiles('current')
  const userFiles = getRagFiles('user')

  return {
    currentDbExists: existsSync(getDbPath('current')),
    currentDocCount: currentFiles.length,
    currentFiles,
    userDbExists: existsSync(getDbPath('user')),
    userDocCount: userFiles.length,
    userFiles,
  }
}

export function formatRagStatus(status = getRagStatus()): string {
  return [
    '# RAG 状态',
    '',
    `项目级文档：${status.currentDocCount}`,
    `项目级索引：${status.currentDbExists ? '已存在' : '未建立'}`,
    `用户级文档：${status.userDocCount}`,
    `用户级索引：${status.userDbExists ? '已存在' : '未建立'}`,
    '',
    '## 项目级文档',
    ...(status.currentFiles.length === 0 ? ['无'] : status.currentFiles.map((file) => `- ${file}`)),
    '',
    '## 用户级文档',
    ...(status.userFiles.length === 0 ? ['无'] : status.userFiles.map((file) => `- ${file}`)),
  ].join('\n')
}

export function listRagDocuments(): string {
  return formatRagStatus(getRagStatus())
}

export function clearRagIndex(scope: 'all' | RagScope = 'current'): string {
  const scopes: RagScope[] = scope === 'all' ? ['current', 'user'] : [scope]
  const cleared: string[] = []
  const skipped: string[] = []

  for (const item of scopes) {
    const dbPath = getDbPath(item)

    if (!existsSync(dbPath)) {
      skipped.push(`${item}: ${dbPath}`)
      continue
    }

    rmSync(dbPath, { recursive: true, force: true })
    cleared.push(`${item}: ${dbPath}`)
  }

  return [
    '# RAG 索引清理结果',
    '',
    '## 已清理',
    ...(cleared.length === 0 ? ['无'] : cleared.map((item) => `- ${item}`)),
    '',
    '## 不存在，跳过',
    ...(skipped.length === 0 ? ['无'] : skipped.map((item) => `- ${item}`)),
  ].join('\n')
}
