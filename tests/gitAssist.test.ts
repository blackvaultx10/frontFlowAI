import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import {
  formatCommitMessage,
  formatGitReview,
  formatGitSummary,
  getGitSnapshot,
} from '../src/utils/gitAssist.js'

function git(cwd: string, args: string[]): void {
  execFileSync('git', args, {
    cwd,
    stdio: 'ignore',
    windowsHide: true,
  })
}

function createRepo(): string {
  const dir = mkdtempSync(join(tmpdir(), 'frontflowai-git-'))
  git(dir, ['init'])
  git(dir, ['config', 'user.email', 'test@example.com'])
  git(dir, ['config', 'user.name', 'Test User'])
  writeFileSync(join(dir, 'README.md'), '# demo\n', 'utf8')
  git(dir, ['add', 'README.md'])
  git(dir, ['commit', '-m', 'init'])
  return dir
}

test('getGitSnapshot returns changes for a repository', async () => {
  const dir = createRepo()
  writeFileSync(join(dir, 'README.md'), '# demo\n\nTODO: update docs\n', 'utf8')

  const snapshot = await getGitSnapshot(dir)

  assert.equal(snapshot.isRepo, true)
  assert.equal(snapshot.changes.some((change) => change.path === 'README.md'), true)
  assert.match(snapshot.diff, /TODO/)
})

test('git assist formatters render summaries and review hints', async () => {
  const dir = createRepo()
  writeFileSync(join(dir, 'README.md'), '# demo\n\nconsole.log(\"debug\")\n', 'utf8')

  const summary = await formatGitSummary(dir)
  const commitMessage = await formatCommitMessage(dir)
  const review = await formatGitReview(dir)

  assert.match(summary, /Git 变更摘要/)
  assert.match(commitMessage, /建议提交信息/)
  assert.match(review, /console\.log/)
})
