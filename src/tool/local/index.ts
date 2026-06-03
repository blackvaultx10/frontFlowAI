import LocalClient from './LocalClient.js'
import bashTool from './bash.js'
import clarifyQuestionsTool from './clarifyQuestions.js'
import confirmTool from './confirm.js'
import debuggerPageTool from './debuggerPage.js'
import globTool from './glob.js'
import grepTool from './grep.js'
import memoryGetTool from './memoryGet.js'
import memorySaveTool from './memorySave.js'
import readSkillTool from './readSkill.js'
import readFileTool from './readFile.js'
import requirementParseTool from './requirementParse.js'
import selectTool from './select.js'
import workflowStateTool from './workflowState.js'
import writeFileTool from './writeFile.js'
import type { ToolClient, ToolDefinition } from '../types.js'

export type LocalToolRuntime = {
  localTools: ToolDefinition[]
  localMap: Record<string, ToolClient>
}

export default function getLocalTool(): LocalToolRuntime {
  const localClient = new LocalClient()
  localClient.registerTool(readSkillTool)
  localClient.registerTool(globTool)
  localClient.registerTool(grepTool)
  localClient.registerTool(readFileTool)
  localClient.registerTool(clarifyQuestionsTool)
  localClient.registerTool(confirmTool)
  localClient.registerTool(writeFileTool)
  localClient.registerTool(bashTool)
  localClient.registerTool(selectTool)
  localClient.registerTool(memoryGetTool)
  localClient.registerTool(memorySaveTool)
  localClient.registerTool(requirementParseTool)
  localClient.registerTool(workflowStateTool)
  localClient.registerTool(debuggerPageTool)

  const localTools = localClient.listTools().tools
  const localMap: Record<string, ToolClient> = {}

  for (const tool of localTools) {
    localMap[tool.name] = localClient
  }

  return {
    localTools,
    localMap,
  }
}
