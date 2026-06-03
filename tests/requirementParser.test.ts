import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  findRequirementBlock,
  formatRequirementSummary,
  getImplementationBlocks,
  parseRequirementMarkdown,
  resolveRequirementMarkdownPath,
} from '../src/workflow/requirementParser.js'

function createTempDir(): string {
  return mkdtempSync(join(tmpdir(), 'frontflowai-req-'))
}

test('parseRequirementMarkdown extracts headings, content and relative images', () => {
  const dir = createTempDir()
  const filePath = join(dir, '需求.md')
  writeFileSync(
    filePath,
    [
      '# 客户管理',
      '',
      '总说明。',
      '',
      '## 1. 列表页',
      '',
      '展示客户列表。',
      '![列表截图](./images/list.png)',
      '',
      '## 2. 详情页',
      '',
      '展示客户详情。',
    ].join('\n'),
    'utf8',
  )

  const requirement = parseRequirementMarkdown(filePath)

  assert.equal(requirement.title, '客户管理')
  assert.equal(requirement.blocks.length, 3)
  assert.equal(requirement.blocks[1]?.title, '1. 列表页')
  assert.equal(requirement.blocks[1]?.images[0]?.alt, '列表截图')
  assert.equal(requirement.blocks[1]?.images[0]?.absolutePath, resolve(dir, 'images/list.png'))
})

test('resolveRequirementMarkdownPath picks the first markdown file from a directory', () => {
  const dir = createTempDir()
  mkdirSync(join(dir, 'nested'))
  writeFileSync(join(dir, 'b.md'), '# B', 'utf8')
  writeFileSync(join(dir, 'nested', 'a.md'), '# A', 'utf8')

  assert.equal(resolveRequirementMarkdownPath(dir), join(dir, 'b.md'))
})

test('findRequirementBlock and getImplementationBlocks prefer numbered feature blocks', () => {
  const dir = createTempDir()
  const filePath = join(dir, 'spec.md')
  writeFileSync(
    filePath,
    ['# 需求', '## 背景', '介绍', '## 1. 新建', '实现新建', '## 2、编辑', '实现编辑'].join('\n'),
    'utf8',
  )

  const requirement = parseRequirementMarkdown(filePath)
  const block = findRequirementBlock(requirement, '请实现编辑')
  const implementationBlocks = getImplementationBlocks(requirement)

  assert.equal(block?.title, '2、编辑')
  assert.deepEqual(implementationBlocks.map((item) => item.title), ['1. 新建', '2、编辑'])
})

test('formatRequirementSummary uses readable Chinese labels and interpolated values', () => {
  const dir = createTempDir()
  const filePath = join(dir, 'spec.md')
  writeFileSync(filePath, ['# 标题', '## 1. 功能', '正文'].join('\n'), 'utf8')

  const requirement = parseRequirementMarkdown(filePath)
  const summary = formatRequirementSummary(requirement, requirement.blocks[1])

  assert.match(summary, /# 需求文档解析结果/)
  assert.match(summary, /文档：/)
  assert.match(summary, /标题：标题/)
  assert.match(summary, /当前匹配功能块/)
  assert.doesNotMatch(summary, /\{requirement|\{targetBlock|\{image/)
})
