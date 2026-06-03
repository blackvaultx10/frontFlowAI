import type { LocalTool } from '../types.js'
import { getMemoryPaths, getNowMemory } from '../../utils/memoryUtils.js'

const memoryGetTool: LocalTool = {
  define: {
    name: 'memory_get',
    description:
      'Read current project-level and user-level long-term memory. Use this before updating memory.',
    inputSchema: {
      type: 'object',
      properties: {},
      required: [],
    },
  },
  handle() {
    const { projectMemory, userMemory } = getNowMemory()
    const { projectMemoryPath, userMemoryPath } = getMemoryPaths()

    return [
      '# 当前长期记忆',
      '',
      `项目级记忆路径：${projectMemoryPath}`,
      projectMemory || '暂无项目级记忆。',
      '',
      `用户级记忆路径：${userMemoryPath}`,
      userMemory || '暂无用户级记忆。',
    ].join('\n')
  },
}

export default memoryGetTool
