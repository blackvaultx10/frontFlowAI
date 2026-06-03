import chalk from 'chalk'
import { marked } from 'marked'
import TerminalRenderer from 'marked-terminal'

marked.setOptions({
  renderer: new TerminalRenderer(),
})

const colorMap = {
  cyan: chalk.cyan,
  gray: chalk.gray,
  green: chalk.green,
  magenta: chalk.hex('#ff69b4'),
  red: chalk.red,
  white: chalk.white,
  yellow: chalk.yellow,
}

type LogColor = keyof typeof colorMap

export default {
  log(text: string, color = 'white'): void {
    const paint = colorMap[color as LogColor] ?? chalk.white
    console.log(paint(text))
  },

  logMarkdown(markdownText: string | null | undefined): void {
    if (!markdownText) {
      return
    }

    console.log(marked.parse(markdownText))
  },
}
