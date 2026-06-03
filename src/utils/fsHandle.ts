import { mkdir, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { homedir } from 'node:os'
import type { ChatCompletionMessageParam } from 'openai/resources/chat/completions'

export async function writeHistoryToFrontFile(
  messages: ChatCompletionMessageParam[],
): Promise<string | undefined> {
  if (messages.length === 0) {
    return undefined
  }

  const projectName = basename(process.cwd())
  const historyDir = join(homedir(), '.front', 'history', projectName)
  const filePath = join(historyDir, `${Date.now()}.json`)

  await mkdir(historyDir, { recursive: true })
  await writeFile(filePath, JSON.stringify(messages, null, 2), 'utf8')

  return filePath
}
