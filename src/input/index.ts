import readline from 'node:readline'
import ansiEscapes from 'ansi-escapes'
import chalk from 'chalk'
import { filterCommands, getAllCommands } from '../commands/index.js'
import { filterFiles, scanFiles } from '../files/index.js'

type ListType = 'command' | 'file'

type ListItem = {
  description?: string
  name?: string
}

type KeyInfo = {
  ctrl?: boolean
  meta?: boolean
  name?: string
}

type ListState = {
  filterText: string
  items: Array<ListItem | string>
  lastRenderedCount: number
  scrollOffset: number
  selectedIndex: number
  triggerPosition: number
  type: ListType | null
  visible: boolean
}

const listState: ListState = {
  filterText: '',
  items: [],
  lastRenderedCount: 0,
  scrollOffset: 0,
  selectedIndex: 0,
  triggerPosition: 0,
  type: null,
  visible: false,
}

let rl: readline.Interface | undefined
let currentLine = ''
let cursorPos = 0
let allFiles: string[] = []
let resolveInput: ((input: string) => void) | undefined
let interruptHandler: (() => void) | undefined
let promptSuspended = false
let sigintHandlerAttached = false
let inputHistory: string[] = []
let historyIndex: number | undefined
let historyDraft = ''
let lastRenderedPromptRows = 1

export function initFileCache(): void {
  allFiles = scanFiles()
}

export function createEnhancedPrompt(interfaceInstance: readline.Interface): void {
  rl = interfaceInstance
  process.stdin.resume()
  rl.resume()
  readline.emitKeypressEvents(process.stdin, rl)

  if (process.stdin.isTTY) {
    process.stdin.setRawMode(true)
  }

  attachKeypressHandler()

  if (!sigintHandlerAttached) {
    process.on('SIGINT', handleSigint)
    sigintHandlerAttached = true
  }
}

export function enhancedQuestion(prompt: string): Promise<string> {
  return new Promise((resolve) => {
    if (!rl) {
      resolve('')
      return
    }

    process.stdin.resume()
    rl.resume()

    if (process.stdin.isTTY) {
      process.stdin.setRawMode(true)
    }

    attachKeypressHandler()

    resolveInput = resolve
    currentLine = ''
    cursorPos = 0
    historyIndex = undefined
    historyDraft = ''
    listState.visible = false
    listState.type = null
    listState.lastRenderedCount = 0
    listState.scrollOffset = 0

    rl.setPrompt(prompt)
    process.stdout.write(prompt)
    lastRenderedPromptRows = 1
  })
}

export function cleanupEnhancedPrompt(): void {
  process.stdin.removeAllListeners('keypress')

  if (process.stdin.isTTY) {
    process.stdin.setRawMode(false)
  }

  if (sigintHandlerAttached) {
    process.off('SIGINT', handleSigint)
    sigintHandlerAttached = false
  }
}

export function setInterruptHandler(handler: (() => void) | undefined): void {
  interruptHandler = handler
}

export function suspendEnhancedPrompt(): void {
  promptSuspended = true
  process.stdin.removeAllListeners('keypress')
  rl?.pause()

  if (process.stdin.isTTY) {
    process.stdin.setRawMode(false)
  }
}

export function resumeEnhancedPrompt(): void {
  promptSuspended = false
  process.stdin.resume()
  rl?.resume()
  readline.emitKeypressEvents(process.stdin, rl)

  if (process.stdin.isTTY) {
    process.stdin.setRawMode(true)
  }

  attachKeypressHandler()
}

function attachKeypressHandler(): void {
  process.stdin.removeAllListeners('keypress')
  process.stdin.on('keypress', (char: string, key: KeyInfo) => {
    handleKeyPress(char, key)
  })
}

function handleSigint(): void {
  if (promptSuspended) {
    return
  }

  if (interruptHandler) {
    interruptHandler()
    return
  }

  rl?.close()
}

function handleKeyPress(char: string, key: KeyInfo): void {
  if (promptSuspended) {
    return
  }

  if (key.ctrl && key.name === 'c') {
    if (interruptHandler) {
      interruptHandler()
    } else {
      clearCurrentInputOrExit()
    }
    return
  }

  if (key.ctrl && key.name === 'd') {
    rl?.close()
    return
  }

  if (!resolveInput) {
    return
  }

  if (listState.visible) {
    handleListKey(char, key)
    return
  }

  handleNormalKey(char, key)
}

function handleNormalKey(char: string, key: KeyInfo): void {
  if (key.name === 'return') {
    submitInput()
    return
  }

  if (key.name === 'backspace') {
    if (cursorPos > 0) {
      currentLine = currentLine.slice(0, cursorPos - 1) + currentLine.slice(cursorPos)
      cursorPos -= 1
    }

    refreshLine()
    checkTrigger()
    return
  }

  if (key.name === 'left') {
    cursorPos = Math.max(0, cursorPos - 1)
    refreshLine()
    return
  }

  if (key.name === 'right') {
    cursorPos = Math.min(currentLine.length, cursorPos + 1)
    refreshLine()
    return
  }

  if (key.name === 'up') {
    navigateHistory(-1)
    return
  }

  if (key.name === 'down') {
    navigateHistory(1)
    return
  }

  if (char && !key.ctrl && !key.meta) {
    historyIndex = undefined
    currentLine = currentLine.slice(0, cursorPos) + char + currentLine.slice(cursorPos)
    cursorPos += char.length
    refreshLine()
    checkTrigger()
  }
}

function checkTrigger(): void {
  const textBeforeCursor = currentLine.slice(0, cursorPos)
  const lastSlashIndex = textBeforeCursor.lastIndexOf('/')

  if (lastSlashIndex === 0) {
    const filterText = textBeforeCursor.slice(lastSlashIndex + 1)

    if (!filterText.includes(' ')) {
      showList('command', filterText, lastSlashIndex)
      return
    }
  }

  const lastAtIndex = textBeforeCursor.lastIndexOf('@')

  if (lastAtIndex !== -1) {
    const beforeAt = textBeforeCursor[lastAtIndex - 1]
    const filterText = textBeforeCursor.slice(lastAtIndex + 1)

    if ((!beforeAt || beforeAt === ' ') && !filterText.includes(' ')) {
      showList('file', filterText, lastAtIndex)
      return
    }
  }

  hideList()
}

function showList(type: ListType, filterText: string, triggerPosition: number): void {
  listState.type = type
  listState.filterText = filterText
  listState.triggerPosition = triggerPosition
  listState.selectedIndex = 0
  listState.scrollOffset = 0
  listState.items = type === 'command' ? filterCommands(filterText) : filterFiles(allFiles, filterText)

  if (listState.items.length === 0) {
    hideList()
    return
  }

  listState.visible = true
  renderList()
}

function hideList(): void {
  if (!listState.visible) {
    return
  }

  clearList()
  listState.visible = false
  listState.type = null
  listState.lastRenderedCount = 0
  listState.scrollOffset = 0
}

function handleListKey(char: string, key: KeyInfo): void {
  if (key.name === 'escape') {
    hideList()
    return
  }

  if (key.name === 'tab') {
    confirmSelection()
    return
  }

  if (key.name === 'up') {
    listState.selectedIndex = Math.max(0, listState.selectedIndex - 1)
    syncListScrollOffset()
    renderList()
    return
  }

  if (key.name === 'down') {
    listState.selectedIndex = Math.min(listState.items.length - 1, listState.selectedIndex + 1)
    syncListScrollOffset()
    renderList()
    return
  }

  if (key.name === 'return') {
    confirmSelection()
    return
  }

  if (key.name === 'backspace') {
    if (cursorPos > listState.triggerPosition + 1) {
      currentLine = currentLine.slice(0, cursorPos - 1) + currentLine.slice(cursorPos)
      cursorPos -= 1
      refreshLine()
      checkTrigger()
      return
    }

    hideList()
    handleNormalKey(char, key)
    return
  }

  if (char && !key.ctrl && !key.meta) {
    currentLine = currentLine.slice(0, cursorPos) + char + currentLine.slice(cursorPos)
    cursorPos += char.length
    refreshLine()
    checkTrigger()
  }
}

function confirmSelection(): void {
  if (!listState.visible || listState.items.length === 0) {
    return
  }

  const selected = listState.items[listState.selectedIndex]

  if (!selected) {
    return
  }

  const before = currentLine.slice(0, listState.triggerPosition)
  const after = currentLine.slice(cursorPos)

  if (listState.type === 'command') {
    const commandName = typeof selected === 'string' ? selected : selected.name ?? ''
    currentLine = `${before}${commandName} ${after}`
    cursorPos = before.length + commandName.length + 1
  } else {
    const filePath = typeof selected === 'string' ? selected : selected.name ?? ''
    const tag = `@[${filePath}] `
    currentLine = `${before}${tag}${after}`
    cursorPos = before.length + tag.length
  }

  hideList()
  refreshLine()
}

function refreshLine(): void {
  if (!rl) {
    return
  }

  const beforeCursor = currentLine.slice(0, cursorPos)
  const afterCursor = currentLine.slice(cursorPos)
  const renderedBeforeCursor = renderInputLine(beforeCursor)
  const renderedAfterCursor = renderInputLine(afterCursor)
  const nextRows = getRenderedRows(rl.getPrompt(), currentLine)

  process.stdout.write(ansiEscapes.eraseLines(lastRenderedPromptRows))
  process.stdout.write(rl.getPrompt() + renderedBeforeCursor + renderedAfterCursor)
  lastRenderedPromptRows = nextRows

  const moveTo = afterCursor.length

  if (moveTo > 0) {
    process.stdout.write(ansiEscapes.cursorBackward(moveTo))
  }
}

function getRenderedRows(prompt: string, input: string): number {
  const columns = process.stdout.columns || 80
  const visibleLength = prompt.length + input.length
  return Math.max(1, Math.ceil((visibleLength + 1) / columns))
}

function renderInputLine(input: string): string {
  return input.replace(/@\[([^\]]+)\]/g, (_match, filePath: string) =>
    chalk.bgMagentaBright.white.bold(`@[${filePath}]`),
  )
}

function renderList(): void {
  if (listState.visible) {
    clearList()
  }

  if (!listState.visible) {
    return
  }

  const maxVisibleItems = 8
  const maxItems = Math.min(listState.items.length, maxVisibleItems)
  const startIndex = listState.scrollOffset
  const endIndex = Math.min(listState.items.length, startIndex + maxItems)
  listState.lastRenderedCount = maxItems
  process.stdout.write('\n')

  for (let index = startIndex; index < endIndex; index += 1) {
    const item = listState.items[index]
    const lineText =
      listState.type === 'command'
        ? `  ${(item as ListItem).name} - ${(item as ListItem).description}`
        : `  ${String(item)}`

    process.stdout.write(index === listState.selectedIndex ? chalk.bgBlue.white(lineText) : lineText)
    process.stdout.write('\n')
  }

  process.stdout.write(ansiEscapes.cursorUp(maxItems + 1))
}

function syncListScrollOffset(): void {
  const maxVisibleItems = 8

  if (listState.selectedIndex < listState.scrollOffset) {
    listState.scrollOffset = listState.selectedIndex
    return
  }

  if (listState.selectedIndex >= listState.scrollOffset + maxVisibleItems) {
    listState.scrollOffset = listState.selectedIndex - maxVisibleItems + 1
  }
}

function clearList(): void {
  const maxItems = listState.lastRenderedCount

  if (!maxItems) {
    return
  }

  process.stdout.write(ansiEscapes.cursorDown(1))

  for (let index = 0; index < maxItems; index += 1) {
    process.stdout.write(ansiEscapes.cursorLeft)
    process.stdout.write(ansiEscapes.eraseLine)

    if (index < maxItems - 1) {
      process.stdout.write(ansiEscapes.cursorDown(1))
    }
  }

  process.stdout.write(ansiEscapes.cursorUp(maxItems))
}

function submitInput(): void {
  hideList()
  refreshLine()
  process.stdout.write('\n')

  if (!resolveInput) {
    return
  }

  const resolve = resolveInput
  resolveInput = undefined
  pushInputHistory(currentLine)
  resolve(currentLine)
}

function pushInputHistory(input: string): void {
  const trimmed = input.trim()

  if (!trimmed) {
    return
  }

  if (inputHistory.at(-1) !== input) {
    inputHistory.push(input)
  }

  if (inputHistory.length > 100) {
    inputHistory = inputHistory.slice(-100)
  }

  historyIndex = undefined
  historyDraft = ''
}

function navigateHistory(direction: -1 | 1): void {
  if (inputHistory.length === 0) {
    return
  }

  if (historyIndex === undefined) {
    if (direction === 1) {
      return
    }

    historyDraft = currentLine
    historyIndex = inputHistory.length - 1
  } else {
    historyIndex += direction
  }

  if (historyIndex < 0) {
    historyIndex = 0
  }

  if (historyIndex >= inputHistory.length) {
    historyIndex = undefined
    currentLine = historyDraft
    cursorPos = currentLine.length
    refreshLine()
    checkTrigger()
    return
  }

  currentLine = inputHistory[historyIndex] ?? ''
  cursorPos = currentLine.length
  refreshLine()
  checkTrigger()
}

function clearCurrentInputOrExit(): void {
  if (currentLine || listState.visible) {
    hideList()
    currentLine = ''
    cursorPos = 0
    historyIndex = undefined
    historyDraft = ''
    refreshLine()
    return
  }

  rl?.close()
}

export function getCommandSuggestions(): ListItem[] {
  return getAllCommands()
}
