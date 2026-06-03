import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)
const maxBuffer = 1024 * 1024 * 4

export type GitChange = {
  path: string
  status: string
}

export type GitSnapshot = {
  isRepo: boolean
  branch?: string
  changes: GitChange[]
  diffStat: string
  diff: string
}

async function runGit(args: string[], cwd = process.cwd()): Promise<string> {
  const { stdout } = await execFileAsync('git', args, {
    cwd,
    encoding: 'utf8',
    maxBuffer,
    windowsHide: true,
  })

  return stdout.replace(/\s+$/u, '')
}

function parseStatus(statusOutput: string): GitChange[] {
  if (!statusOutput.trim()) {
    return []
  }

  return statusOutput.split(/\r?\n/).map((line) => ({
    status: line.slice(0, 2).trim() || '??',
    path: line.slice(3).trim(),
  }))
}

function truncate(text: string, maxLength = 20000): string {
  if (text.length <= maxLength) {
    return text
  }

  return `${text.slice(0, maxLength)}\n\n[内容已截断：剩余 ${text.length - maxLength} 字符]`
}

export async function getGitSnapshot(cwd = process.cwd()): Promise<GitSnapshot> {
  try {
    await runGit(['rev-parse', '--is-inside-work-tree'], cwd)
  } catch {
    return {
      isRepo: false,
      changes: [],
      diffStat: '',
      diff: '',
    }
  }

  const [branch, status, diffStat, diff] = await Promise.all([
    runGit(['branch', '--show-current'], cwd).catch(() => ''),
    runGit(['status', '--porcelain'], cwd).catch(() => ''),
    runGit(['diff', '--stat'], cwd).catch(() => ''),
    runGit(['diff', '--', '.'], cwd).catch(() => ''),
  ])

  return {
    isRepo: true,
    ...(branch ? { branch } : {}),
    changes: parseStatus(status),
    diffStat,
    diff: truncate(diff),
  }
}

function ensureRepo(snapshot: GitSnapshot): string | undefined {
  return snapshot.isRepo ? undefined : '当前目录不是 Git 仓库。'
}

export async function formatGitDiff(cwd = process.cwd()): Promise<string> {
  const snapshot = await getGitSnapshot(cwd)
  const repoError = ensureRepo(snapshot)

  if (repoError) {
    return repoError
  }

  return [
    '# Git Diff',
    '',
    snapshot.diff || '当前没有未暂存 diff。',
  ].join('\n')
}

export async function formatGitSummary(cwd = process.cwd()): Promise<string> {
  const snapshot = await getGitSnapshot(cwd)
  const repoError = ensureRepo(snapshot)

  if (repoError) {
    return repoError
  }

  return [
    '# Git 变更摘要',
    '',
    `分支：${snapshot.branch || '未知'}`,
    `变更文件数：${snapshot.changes.length}`,
    '',
    '## 文件',
    ...(snapshot.changes.length === 0
      ? ['无变更']
      : snapshot.changes.map((change) => `- ${change.status} ${change.path}`)),
    '',
    '## Diff Stat',
    snapshot.diffStat || '无未暂存 diff。',
  ].join('\n')
}

export async function formatCommitMessage(cwd = process.cwd()): Promise<string> {
  const snapshot = await getGitSnapshot(cwd)
  const repoError = ensureRepo(snapshot)

  if (repoError) {
    return repoError
  }

  if (snapshot.changes.length === 0) {
    return '当前没有可生成提交信息的变更。'
  }

  const paths = snapshot.changes.map((change) => change.path)
  const hasTests = paths.some((path) => /(^|\/)tests?\//i.test(path) || /\.test\./i.test(path))
  const hasDocs = paths.some((path) => /\.(md|mdx)$/i.test(path) || /readme/i.test(path))
  const hasSource = paths.some((path) => /(^|\/)src\//i.test(path))
  const type = hasSource ? 'feat' : hasTests ? 'test' : hasDocs ? 'docs' : 'chore'
  const scope = hasSource
    ? 'frontend-workflow'
    : hasTests
      ? 'tests'
      : hasDocs
        ? 'docs'
        : 'project'

  return [
    '# 建议提交信息',
    '',
    '```text',
    `${type}(${scope}): update ${paths.length} file${paths.length > 1 ? 's' : ''}`,
    '```',
    '',
    '## 依据',
    ...paths.slice(0, 20).map((path) => `- ${path}`),
    paths.length > 20 ? `- 其余 ${paths.length - 20} 个文件已省略` : '',
  ].filter(Boolean).join('\n')
}

export async function formatGitReview(cwd = process.cwd()): Promise<string> {
  const snapshot = await getGitSnapshot(cwd)
  const repoError = ensureRepo(snapshot)

  if (repoError) {
    return repoError
  }

  const findings: string[] = []

  if (snapshot.changes.length === 0) {
    findings.push('未发现 Git 变更。')
  }

  if (/\.front\/settings\.json|\.env|id_rsa|id_ed25519|\.pem|\.key/i.test(snapshot.diff)) {
    findings.push('diff 中出现疑似敏感文件路径，请确认没有提交密钥或私有配置。')
  }

  if (/console\.log\(/.test(snapshot.diff)) {
    findings.push('diff 中包含 console.log，请确认是否为调试残留。')
  }

  if (/TODO|FIXME/i.test(snapshot.diff)) {
    findings.push('diff 中包含 TODO/FIXME，请确认是否需要在交付前处理。')
  }

  return [
    '# Git Review',
    '',
    '## 风险提示',
    ...findings.map((finding) => `- ${finding}`),
    '',
    '## 变更摘要',
    await formatGitSummary(cwd),
  ].join('\n')
}
