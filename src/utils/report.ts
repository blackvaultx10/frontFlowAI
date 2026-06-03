import { analyzeProject, formatProjectProfile } from './projectProfile.js'
import { getGitSnapshot } from './gitAssist.js'
import { formatWorkflowState, readWorkflowState } from '../workflow/workflowState.js'

function formatList(values: string[]): string[] {
  return values.length === 0 ? ['- None'] : values.map((value) => `- ${value}`)
}

export async function formatStatusReport(): Promise<string> {
  const profile = analyzeProject()
  const workflowState = readWorkflowState()
  const git = await getGitSnapshot()

  return [
    '# frontFlowAI Status Report',
    '',
    '## Project',
    `Summary: ${profile.summary}`,
    `Package manager: ${profile.packageManager ?? 'unknown'}`,
    '',
    '## Workflow',
    `Phase: ${workflowState.phase}`,
    `Requirement: ${workflowState.requirementFile ?? 'none'}`,
    `Target block: ${workflowState.targetBlock ?? 'none'}`,
    `Browser URL: ${workflowState.browserUrl ?? 'none'}`,
    `Console errors: ${workflowState.consoleErrors.length}`,
    '',
    '## Git',
    git.isRepo ? `Branch: ${git.branch || 'unknown'}` : 'Not a Git repository',
    git.isRepo ? `Changed files: ${git.changes.length}` : '',
    ...(git.isRepo && git.changes.length > 0 ? git.changes.map((change) => `- ${change.status} ${change.path}`) : []),
  ].filter(Boolean).join('\n')
}

export async function formatHandoffReport(): Promise<string> {
  const profile = analyzeProject()
  const workflowState = readWorkflowState()
  const git = await getGitSnapshot()
  const changedFiles = git.isRepo
    ? git.changes.map((change) => change.path)
    : workflowState.changedFiles
  const validationItems = [
    workflowState.consoleErrors.length === 0
      ? 'Browser console has no recorded errors in current workflow state.'
      : `Browser console has ${workflowState.consoleErrors.length} recorded error(s).`,
    workflowState.screenshotPath
      ? `Screenshot captured: ${workflowState.screenshotPath}`
      : 'No screenshot captured yet.',
    git.isRepo && git.changes.length > 0
      ? 'Git changes are present and should be reviewed before commit.'
      : 'No Git changes detected.',
  ]

  return [
    '# Frontend Handoff Report',
    '',
    '## Scope',
    `Requirement: ${workflowState.requirementFile ?? 'none'}`,
    `Target block: ${workflowState.targetBlock ?? 'none'}`,
    `Workflow phase: ${workflowState.phase}`,
    '',
    '## Project Profile',
    formatProjectProfile(profile),
    '',
    '## Changed Files',
    ...formatList(changedFiles),
    '',
    '## Validation',
    ...validationItems.map((item) => `- ${item}`),
    '',
    '## Current Workflow State',
    formatWorkflowState(workflowState),
  ].join('\n')
}
