import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { analyzeProject, formatProjectProfile } from '../src/utils/projectProfile.js'

function createProject(): string {
  const dir = mkdtempSync(join(tmpdir(), 'frontflowai-profile-'))
  mkdirSync(join(dir, 'src', 'pages'), { recursive: true })
  mkdirSync(join(dir, 'src', 'components'), { recursive: true })
  mkdirSync(join(dir, 'src', 'services'), { recursive: true })
  mkdirSync(join(dir, 'config', 'routes', 'modules'), { recursive: true })
  mkdirSync(join(dir, 'src', 'utils', 'base', 'operateConfig', 'modules'), { recursive: true })
  writeFileSync(join(dir, 'package-lock.json'), '{}', 'utf8')
  writeFileSync(join(dir, 'tsconfig.json'), '{}', 'utf8')
  writeFileSync(
    join(dir, 'package.json'),
    JSON.stringify(
      {
        dependencies: {
          '@umijs/max': '^4.0.0',
          '@zhcxkj/react-antd-extends': '^1.0.0',
          antd: '^5.0.0',
          axios: '^1.0.0',
          react: '^18.0.0',
          zustand: '^4.0.0',
        },
        devDependencies: {
          typescript: '^5.0.0',
          vitest: '^1.0.0',
        },
        scripts: {
          test: 'vitest',
        },
      },
      null,
      2,
    ),
    'utf8',
  )
  return dir
}

test('analyzeProject detects frontend stack and directories', () => {
  const profile = analyzeProject(createProject())

  assert.equal(profile.packageManager, 'npm')
  assert.equal(profile.frameworks.includes('React'), true)
  assert.equal(profile.frameworks.includes('Umi'), true)
  assert.equal(profile.uiLibraries.includes('Ant Design'), true)
  assert.equal(profile.uiLibraries.includes('@zhcxkj/react-antd-extends'), true)
  assert.equal(profile.stateLibraries.includes('Zustand'), true)
  assert.equal(profile.requestLibraries.includes('axios'), true)
  assert.equal(profile.testTools.includes('Vitest'), true)
  assert.equal(profile.directories.pages.includes('src/pages'), true)
  assert.equal(profile.directories.routes.includes('config/routes/modules'), true)
  assert.equal(profile.directories.permissions.includes('src/utils/base/operateConfig/modules'), true)
})

test('formatProjectProfile renders readable project profile', () => {
  const output = formatProjectProfile(analyzeProject(createProject()))

  assert.match(output, /# 项目画像/)
  assert.match(output, /框架：React、Umi/)
  assert.match(output, /页面目录：src\/pages/)
  assert.match(output, /接口目录：src\/services/)
})
